import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function getRollingLinkedInVersion(date = new Date(), monthsBack = 1) {
  let year = date.getUTCFullYear();
  let month = date.getUTCMonth() + 1 - monthsBack;
  while (month <= 0) {
    month += 12;
    year -= 1;
  }
  return `${year}${String(month).padStart(2, '0')}`;
}

export function checkLinkedInTokenAge(issuedAtIso, now = new Date()) {
  if (!issuedAtIso) {
    return { configured: false, ageDays: null, daysRemaining: null, shouldWarn: false, expired: false };
  }
  const issuedMs = Date.parse(issuedAtIso);
  if (!Number.isFinite(issuedMs)) {
    return { configured: false, ageDays: null, daysRemaining: null, shouldWarn: false, expired: false };
  }
  const ageDays = Math.floor((now.getTime() - issuedMs) / 86_400_000);
  const daysRemaining = Math.max(0, 60 - ageDays);
  return {
    configured: true,
    ageDays,
    daysRemaining,
    shouldWarn: ageDays >= 50,
    expired: ageDays >= 60,
  };
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

export function resolveInstagramGraphHost(accessToken, explicitHost = '') {
  const cleanHost = String(explicitHost || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (cleanHost && cleanHost !== 'auto') return cleanHost;
  return /^IG[A-Z0-9]/.test(String(accessToken || '').trim())
    ? 'graph.instagram.com'
    : 'graph.facebook.com';
}

export async function resolveInstagramUserId({
  accessToken,
  explicitUserId = '',
  graphHost = resolveInstagramGraphHost(accessToken),
  graphVersion = 'v21.0',
  fetchImpl = fetch,
}) {
  const trimmed = String(explicitUserId || '').trim();
  if (trimmed && trimmed.toLowerCase() !== 'me') return trimmed;

  if (graphHost === 'graph.instagram.com') {
    const meUrl = `https://graph.instagram.com/${graphVersion}/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetchImpl(meUrl, { method: 'GET' });
    const data = await parseJsonSafe(res);
    const resolved = data?.user_id || data?.id;
    if (res.ok && resolved) return String(resolved);
    throw new Error(
      `Unable to resolve Instagram User ID from graph.instagram.com/me (${res.status}): ${JSON.stringify(data)}`,
    );
  }

  throw new Error('Missing IG_USER_ID (numeric Instagram Business Account ID).');
}

export async function publishToInstagram({
  accessToken,
  igUserId = '',
  imageUrl,
  videoUrl = '',
  caption,
  graphVersion = 'v21.0',
  graphHost = '',
  pollIntervalMs = 2500,
  maxPolls = 18,
  fetchImpl = fetch,
}) {
  const cleanToken = String(accessToken || '').trim();
  if (!cleanToken) {
    throw new Error('Missing IG_ACCESS_TOKEN.');
  }
  const useReelsVideo = Boolean(videoUrl && /^https:\/\//i.test(videoUrl));
  if (!useReelsVideo && (!imageUrl || !/^https:\/\//i.test(imageUrl))) {
    throw new Error(`Instagram image_url or video_url must be a public HTTPS URL. Got: ${imageUrl}`);
  }

  const host = resolveInstagramGraphHost(cleanToken, graphHost);
  const resolvedUserId = await resolveInstagramUserId({
    accessToken: cleanToken,
    explicitUserId: igUserId,
    graphHost: host,
    graphVersion,
    fetchImpl,
  });

  const base = `https://${host}/${graphVersion}/${encodeURIComponent(resolvedUserId)}`;
  const mediaParams = useReelsVideo
    ? {
        media_type: 'REELS',
        video_url: videoUrl,
        share_to_feed: 'true',
        caption,
        access_token: cleanToken,
      }
    : {
        image_url: imageUrl,
        caption,
        access_token: cleanToken,
      };
  const createRes = await fetchImpl(`${base}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(mediaParams).toString(),
  });
  const createData = await parseJsonSafe(createRes);
  if (!createRes.ok || !createData.id) {
    const msg = createData?.error?.message || JSON.stringify(createData);
    throw new Error(`Instagram media container creation failed (${createRes.status}): ${msg}`);
  }

  const creationId = String(createData.id);
  for (let i = 0; i < maxPolls; i++) {
    const statusUrl = `https://${host}/${graphVersion}/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(cleanToken)}`;
    const statusRes = await fetchImpl(statusUrl, { method: 'GET' });
    const statusData = await parseJsonSafe(statusRes);
    const code = statusData?.status_code;
    if (code === 'FINISHED' || code === 'PUBLISHED') break;
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error(`Instagram container ${creationId} failed processing: ${JSON.stringify(statusData)}`);
    }
    if (i < maxPolls - 1 && pollIntervalMs > 0) {
      await new Promise((r) => setTimeout(r, pollIntervalMs));
    }
  }

  const publishRes = await fetchImpl(`${base}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      creation_id: creationId,
      access_token: cleanToken,
    }).toString(),
  });
  const publishData = await parseJsonSafe(publishRes);
  if (!publishRes.ok || !publishData.id) {
    const msg = publishData?.error?.message || JSON.stringify(publishData);
    throw new Error(`Instagram media_publish failed (${publishRes.status}): ${msg}`);
  }

  return {
    platform: 'instagram',
    mediaType: useReelsVideo ? 'REELS' : 'IMAGE',
    creationId,
    postId: String(publishData.id),
  };
}

export async function publishToThreads({
  accessToken,
  threadsUserId = '',
  text,
  imageUrl = '',
  videoUrl = '',
  pollIntervalMs = 2500,
  maxPolls = 12,
  fetchImpl = fetch,
}) {
  const token = String(accessToken || '').trim();
  if (!token) throw new Error('Missing THREADS_ACCESS_TOKEN.');

  let uid = String(threadsUserId || '').trim();
  if (!uid || uid.toLowerCase() === 'me') {
    const meRes = await fetchImpl(
      `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`,
      { method: 'GET' },
    );
    const meData = await parseJsonSafe(meRes);
    if (!meRes.ok || !meData?.id) {
      throw new Error(`Threads /me resolution failed (${meRes.status}): ${JSON.stringify(meData)}`);
    }
    uid = String(meData.id);
  }

  const hasVideo = Boolean(videoUrl && /^https:\/\//i.test(videoUrl));
  const hasImage = !hasVideo && Boolean(imageUrl && /^https:\/\//i.test(imageUrl));
  const params = new URLSearchParams({
    media_type: hasVideo ? 'VIDEO' : hasImage ? 'IMAGE' : 'TEXT',
    text: String(text || '').slice(0, 500),
    access_token: token,
  });
  if (hasVideo) params.set('video_url', videoUrl);
  else if (hasImage) params.set('image_url', imageUrl);

  const base = `https://graph.threads.net/v1.0/${encodeURIComponent(uid)}`;
  const createRes = await fetchImpl(`${base}/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const createData = await parseJsonSafe(createRes);
  if (!createRes.ok || !createData?.id) {
    throw new Error(`Threads container creation failed (${createRes.status}): ${JSON.stringify(createData)}`);
  }

  const creationId = String(createData.id);
  if (hasVideo || hasImage) {
    for (let i = 0; i < maxPolls; i++) {
      const statusRes = await fetchImpl(
        `https://graph.threads.net/v1.0/${encodeURIComponent(creationId)}?fields=status,error_message&access_token=${encodeURIComponent(token)}`,
        { method: 'GET' },
      );
      const statusData = await parseJsonSafe(statusRes);
      if (statusData?.status === 'FINISHED' || statusData?.status === 'PUBLISHED') break;
      if (statusData?.status === 'ERROR' || statusData?.status === 'EXPIRED') {
        throw new Error(`Threads container ${creationId} failed: ${JSON.stringify(statusData)}`);
      }
      if (i < maxPolls - 1 && pollIntervalMs > 0) {
        await new Promise((r) => setTimeout(r, pollIntervalMs));
      }
    }
  }

  const pubRes = await fetchImpl(`${base}/threads_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ creation_id: creationId, access_token: token }).toString(),
  });
  const pubData = await parseJsonSafe(pubRes);
  if (!pubRes.ok || !pubData?.id) {
    throw new Error(`Threads publish failed (${pubRes.status}): ${JSON.stringify(pubData)}`);
  }
  return {
    platform: 'threads',
    userId: uid,
    postId: String(pubData.id),
  };
}

export async function publishToPinterest({
  accessToken,
  boardId,
  title,
  description,
  link,
  imageUrl,
  altText = 'LocalDocKit zero-upload offline tool',
  apiBaseUrl = 'https://api.pinterest.com',
  fetchImpl = fetch,
}) {
  const token = String(accessToken || '').trim();
  const board = String(boardId || '').trim();
  if (!token || !board) {
    throw new Error('Missing PINTEREST_ACCESS_TOKEN or PINTEREST_BOARD_ID.');
  }
  if (!imageUrl || !/^https:\/\//i.test(imageUrl)) {
    throw new Error(`Pinterest requires public HTTPS imageUrl. Got: ${imageUrl}`);
  }
  const base = apiBaseUrl.replace(/\/+$/, '');
  const res = await fetchImpl(`${base}/v5/pins`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      board_id: board,
      title: String(title || '').slice(0, 100),
      description: String(description || '').slice(0, 800),
      link,
      alt_text: String(altText).slice(0, 500),
      media_source: {
        source_type: 'image_url',
        url: imageUrl,
      },
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.id) {
    throw new Error(`Pinterest pin publish failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return {
    platform: 'pinterest',
    pinId: String(data.id),
  };
}

export async function resolveLinkedInPersonUrn({
  accessToken,
  explicitUrn = '',
  fetchImpl = fetch,
}) {
  if (explicitUrn) {
    return explicitUrn.startsWith('urn:li:') ? explicitUrn : `urn:li:person:${explicitUrn}`;
  }

  const userinfoRes = await fetchImpl('https://api.linkedin.com/v2/userinfo', {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (userinfoRes.ok) {
    const info = await parseJsonSafe(userinfoRes);
    if (info?.sub) return `urn:li:person:${info.sub}`;
  }

  const meRes = await fetchImpl('https://api.linkedin.com/v2/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (meRes.ok) {
    const me = await parseJsonSafe(meRes);
    if (me?.id) return `urn:li:person:${me.id}`;
  }

  throw new Error(
    'Unable to resolve LinkedIn Person URN from /v2/userinfo or /v2/me. Grant openid/profile scope or set LINKEDIN_PERSON_URN.',
  );
}

export async function publishToLinkedIn({
  accessToken,
  personUrn = '',
  imageBuffer,
  commentary,
  title = 'LocalDocKit Offline Tool',
  altText = 'LocalDocKit zero-upload document and photo guide card',
  apiVersion = getRollingLinkedInVersion(),
  fetchImpl = fetch,
}) {
  if (!accessToken) {
    throw new Error('Missing LINKEDIN_ACCESS_TOKEN.');
  }
  if (!imageBuffer || imageBuffer.length === 0) {
    throw new Error('Missing imageBuffer for LinkedIn upload.');
  }

  const authorUrn = await resolveLinkedInPersonUrn({
    accessToken,
    explicitUrn: personUrn,
    fetchImpl,
  });

  const restHeaders = (version) => ({
    Authorization: `Bearer ${accessToken}`,
    'X-Restli-Protocol-Version': '2.0.0',
    'LinkedIn-Version': version,
    'Content-Type': 'application/json',
  });

  let activeVersion = apiVersion;
  let initRes = await fetchImpl('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST',
    headers: restHeaders(activeVersion),
    body: JSON.stringify({
      initializeUploadRequest: { owner: authorUrn },
    }),
  });
  let initData = await parseJsonSafe(initRes);

  if (initRes.status === 426 || String(initData?.code || '').includes('VERSION')) {
    activeVersion = getRollingLinkedInVersion(new Date(), 2);
    initRes = await fetchImpl('https://api.linkedin.com/rest/images?action=initializeUpload', {
      method: 'POST',
      headers: restHeaders(activeVersion),
      body: JSON.stringify({
        initializeUploadRequest: { owner: authorUrn },
      }),
    });
    initData = await parseJsonSafe(initRes);
  }

  const uploadUrl = initData?.value?.uploadUrl;
  const imageUrn = initData?.value?.image;
  if (!initRes.ok || !uploadUrl || !imageUrn) {
    throw new Error(`LinkedIn image initializeUpload failed (${initRes.status}): ${JSON.stringify(initData)}`);
  }

  const putRes = await fetchImpl(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    body: imageBuffer,
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`LinkedIn binary image PUT failed (${putRes.status}): ${errText}`);
  }

  const postRes = await fetchImpl('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: restHeaders(activeVersion),
    body: JSON.stringify({
      author: authorUrn,
      commentary,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      content: {
        media: {
          title: String(title).slice(0, 120),
          id: imageUrn,
          altText: String(altText).slice(0, 200),
        },
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  });

  if (!postRes.ok) {
    const errBody = await parseJsonSafe(postRes);
    throw new Error(`LinkedIn /rest/posts failed (${postRes.status}): ${JSON.stringify(errBody)}`);
  }

  const postUrn = postRes.headers?.get?.('x-restli-id') || postRes.headers?.get?.('x-linkedin-id') || 'published';
  return {
    platform: 'linkedin',
    authorUrn,
    imageUrn,
    postUrn,
    apiVersion: activeVersion,
  };
}

export function buildBlueskyFacets(text = '') {
  const encoder = new TextEncoder();
  const facets = [];
  const tokenRe = /(https?:\/\/[^\s]+|#[A-Za-z0-9_]+)/g;
  let match;
  while ((match = tokenRe.exec(text)) !== null) {
    const token = match[0];
    const prefixBytes = encoder.encode(text.slice(0, match.index)).byteLength;
    const tokenBytes = encoder.encode(token).byteLength;
    if (token.startsWith('http')) {
      facets.push({
        index: { byteStart: prefixBytes, byteEnd: prefixBytes + tokenBytes },
        features: [{ $type: 'app.bsky.richtext.facet#link', uri: token }],
      });
    } else if (token.startsWith('#')) {
      facets.push({
        index: { byteStart: prefixBytes, byteEnd: prefixBytes + tokenBytes },
        features: [{ $type: 'app.bsky.richtext.facet#tag', tag: token.slice(1) }],
      });
    }
  }
  return facets;
}

export async function publishToBluesky({
  handle,
  appPassword,
  imageBuffer,
  text,
  altText = 'LocalDocKit zero-upload offline studio card',
  serviceUrl = 'https://bsky.social',
  width = 1080,
  height = 1350,
  fetchImpl = fetch,
}) {
  const identifier = String(handle || '').trim().replace(/^@/, '');
  const password = String(appPassword || '').trim();
  if (!identifier || !password) {
    throw new Error('Missing BLUESKY_HANDLE or BLUESKY_APP_PASSWORD.');
  }
  const base = serviceUrl.replace(/\/+$/, '');
  const sessionRes = await fetchImpl(`${base}/xrpc/com.atproto.server.createSession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  const sessionData = await parseJsonSafe(sessionRes);
  if (!sessionRes.ok || !sessionData?.accessJwt || !sessionData?.did) {
    throw new Error(`Bluesky auth failed (${sessionRes.status}): ${JSON.stringify(sessionData)}`);
  }

  let embed;
  if (imageBuffer && imageBuffer.length > 0) {
    const blobRes = await fetchImpl(`${base}/xrpc/com.atproto.repo.uploadBlob`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sessionData.accessJwt}`,
        'Content-Type': 'image/jpeg',
      },
      body: imageBuffer,
    });
    const blobData = await parseJsonSafe(blobRes);
    if (!blobRes.ok || !blobData?.blob) {
      throw new Error(`Bluesky image upload failed (${blobRes.status}): ${JSON.stringify(blobData)}`);
    }
    embed = {
      $type: 'app.bsky.embed.images',
      images: [
        {
          alt: String(altText).slice(0, 1000),
          image: blobData.blob,
          aspectRatio: { width, height },
        },
      ],
    };
  }

  const cleanText = String(text || '').slice(0, 300);
  const facets = buildBlueskyFacets(cleanText);
  const record = {
    $type: 'app.bsky.feed.post',
    text: cleanText,
    createdAt: new Date().toISOString(),
    ...(facets.length > 0 ? { facets } : {}),
    ...(embed ? { embed } : {}),
  };

  const postRes = await fetchImpl(`${base}/xrpc/com.atproto.repo.createRecord`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sessionData.accessJwt}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      repo: sessionData.did,
      collection: 'app.bsky.feed.post',
      record,
    }),
  });
  const postData = await parseJsonSafe(postRes);
  if (!postRes.ok || !postData?.uri) {
    throw new Error(`Bluesky createRecord failed (${postRes.status}): ${JSON.stringify(postData)}`);
  }
  return {
    platform: 'bluesky',
    did: sessionData.did,
    uri: postData.uri,
  };
}

export async function publishToMastodon({
  instanceUrl = 'https://mastodon.social',
  accessToken,
  imageBuffer,
  status,
  altText = 'LocalDocKit zero-upload offline studio card',
  fetchImpl = fetch,
}) {
  const token = String(accessToken || '').trim();
  const base = `https://${String(instanceUrl || 'https://mastodon.social').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  if (!token) {
    throw new Error('Missing MASTODON_ACCESS_TOKEN.');
  }

  const mediaIds = [];
  if (imageBuffer && imageBuffer.length > 0) {
    const form = new FormData();
    form.append('file', new Blob([imageBuffer], { type: 'image/jpeg' }), 'localdockit-card.jpg');
    form.append('description', String(altText).slice(0, 1400));
    const mediaRes = await fetchImpl(`${base}/api/v2/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const mediaData = await parseJsonSafe(mediaRes);
    if (!mediaRes.ok || !mediaData?.id) {
      throw new Error(`Mastodon media upload failed (${mediaRes.status}): ${JSON.stringify(mediaData)}`);
    }
    mediaIds.push(String(mediaData.id));
  }

  const statusRes = await fetchImpl(`${base}/api/v1/statuses`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: String(status || '').slice(0, 500),
      visibility: 'public',
      ...(mediaIds.length > 0 ? { media_ids: mediaIds } : {}),
    }),
  });
  const statusData = await parseJsonSafe(statusRes);
  if (!statusRes.ok || !statusData?.id) {
    throw new Error(`Mastodon status post failed (${statusRes.status}): ${JSON.stringify(statusData)}`);
  }
  return {
    platform: 'mastodon',
    id: String(statusData.id),
    url: statusData.url || '',
  };
}

export async function publishToTelegram({
  botToken,
  chatId,
  imageBuffer,
  caption,
  buttonText = 'Open Tool Free (0 Uploads) ->',
  buttonUrl,
  fetchImpl = fetch,
}) {
  const token = String(botToken || '').trim();
  const targetChat = String(chatId || '').trim();
  if (!token || !targetChat) {
    throw new Error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID.');
  }
  const base = `https://api.telegram.org/bot${token}`;
  const replyMarkup = buttonUrl
    ? JSON.stringify({
        inline_keyboard: [[{ text: buttonText, url: buttonUrl }]],
      })
    : undefined;

  let res;
  if (imageBuffer && imageBuffer.length > 0) {
    const form = new FormData();
    form.append('chat_id', targetChat);
    form.append('photo', new Blob([imageBuffer], { type: 'image/jpeg' }), 'localdockit-card.jpg');
    form.append('caption', String(caption || '').slice(0, 1024));
    form.append('parse_mode', 'HTML');
    if (replyMarkup) form.append('reply_markup', replyMarkup);
    res = await fetchImpl(`${base}/sendPhoto`, { method: 'POST', body: form });
  } else {
    res = await fetchImpl(`${base}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChat,
        text: String(caption || '').slice(0, 4096),
        parse_mode: 'HTML',
        ...(replyMarkup ? { reply_markup: JSON.parse(replyMarkup) } : {}),
      }),
    });
  }
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.ok) {
    throw new Error(`Telegram publish failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return {
    platform: 'telegram',
    messageId: data?.result?.message_id ?? null,
  };
}

export async function publishToDevTo({
  apiKey,
  title,
  bodyMarkdown,
  canonicalUrl,
  tags = [],
  mainImageUrl = '',
  fetchImpl = fetch,
}) {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('Missing DEVTO_API_KEY.');

  const existingRes = await fetchImpl('https://dev.to/api/articles/me?per_page=100', {
    method: 'GET',
    headers: { 'api-key': key },
  });
  if (existingRes.ok) {
    const existingList = await parseJsonSafe(existingRes);
    if (Array.isArray(existingList)) {
      const dupe = existingList.find((a) => a?.canonical_url === canonicalUrl);
      if (dupe) {
        return { platform: 'devto', skipped: 'already_published', id: dupe.id, url: dupe.url };
      }
    }
  }

  const sanitizedTags = tags
    .map((t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 4);

  const createRes = await fetchImpl('https://dev.to/api/articles', {
    method: 'POST',
    headers: {
      'api-key': key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      article: {
        title: String(title || '').slice(0, 140),
        published: true,
        body_markdown: bodyMarkdown,
        canonical_url: canonicalUrl,
        tags: sanitizedTags,
        ...(mainImageUrl ? { main_image: mainImageUrl } : {}),
      },
    }),
  });
  const createData = await parseJsonSafe(createRes);
  if (!createRes.ok || !createData?.id) {
    throw new Error(`Dev.to publish failed (${createRes.status}): ${JSON.stringify(createData)}`);
  }
  return {
    platform: 'devto',
    id: createData.id,
    url: createData.url || '',
  };
}

export async function publishToHashnode({
  token,
  publicationId,
  title,
  contentMarkdown,
  canonicalUrl,
  tags = [],
  coverImageUrl = '',
  fetchImpl = fetch,
}) {
  const auth = String(token || '').trim();
  const pubId = String(publicationId || '').trim();
  if (!auth || !pubId) {
    throw new Error('Missing HASHNODE_TOKEN or HASHNODE_PUBLICATION_ID.');
  }
  const cleanTags = tags
    .map((t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 5)
    .map((slug) => ({ slug, name: slug }));

  const mutation = `
    mutation PublishPost($input: PublishPostInput!) {
      publishPost(input: $input) {
        post {
          id
          url
        }
      }
    }
  `;
  const res = await fetchImpl('https://gql.hashnode.com', {
    method: 'POST',
    headers: {
      Authorization: auth,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        input: {
          title: String(title || '').slice(0, 140),
          publicationId: pubId,
          contentMarkdown,
          originalArticleURL: canonicalUrl,
          tags: cleanTags,
          ...(coverImageUrl ? { coverImageOptions: { coverImageURL: coverImageUrl } } : {}),
        },
      },
    }),
  });
  const data = await parseJsonSafe(res);
  const post = data?.data?.publishPost?.post;
  if (!res.ok || data?.errors?.length || !post?.id) {
    throw new Error(`Hashnode publish failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return {
    platform: 'hashnode',
    id: post.id,
    url: post.url || '',
  };
}

export async function publishToDiscord({
  webhookUrl,
  title,
  description,
  url,
  imageUrl = '',
  fetchImpl = fetch,
}) {
  const hook = String(webhookUrl || '').trim();
  if (!hook) throw new Error('Missing DISCORD_WEBHOOK_URL.');
  const res = await fetchImpl(hook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'LocalDocKit Studio',
      embeds: [
        {
          title: String(title || '').slice(0, 250),
          description: String(description || '').slice(0, 2000),
          url,
          color: 1013358,
          ...(imageUrl ? { image: { url: imageUrl } } : {}),
          footer: { text: '0 Bytes Uploaded • Web PWA & Android APK' },
        },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Discord webhook failed (${res.status}): ${errText}`);
  }
  return { platform: 'discord', ok: true };
}

function parseArgs(argv) {
  const args = {
    meta: '',
    imageUrl: '',
    videoUrl: '',
    platform: 'all',
    dryRun: false,
    requireConfigured: false,
  };
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const [key, ...rest] = raw.slice(2).split('=');
    const val = rest.join('=');
    if (key === 'meta') args.meta = path.resolve(process.cwd(), val);
    else if (key === 'image-url') args.imageUrl = val;
    else if (key === 'video-url') args.videoUrl = val;
    else if (key === 'platform') args.platform = (val || 'all').toLowerCase();
    else if (key === 'dry-run') args.dryRun = val !== 'false';
    else if (key === 'require-configured') args.requireConfigured = val !== 'false';
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.meta || !fs.existsSync(args.meta)) {
    throw new Error(`Missing --meta=<post.json> file: ${args.meta}`);
  }
  const post = JSON.parse(fs.readFileSync(args.meta, 'utf8'));
  const imageBuffer = fs.readFileSync(post.imagePath);

  const tokenCheck = checkLinkedInTokenAge(process.env.LINKEDIN_TOKEN_ISSUED_AT);
  if (tokenCheck.configured) {
    console.log(
      `[SOCIAL] LinkedIn token age: ${tokenCheck.ageDays}d (${tokenCheck.daysRemaining}d remaining before 60d expiry)`,
    );
    if (tokenCheck.shouldWarn) {
      console.warn(
        `::warning::LinkedIn access token is ${tokenCheck.ageDays} days old (${tokenCheck.daysRemaining} days left). Re-authorize OAuth and update LINKEDIN_ACCESS_TOKEN.`,
      );
    }
  }

  const requested = new Set(args.platform.split(',').map((s) => s.trim()).filter(Boolean));
  const wantAll = requested.has('all');
  const wantBoth = requested.has('both');
  const want = (name) => wantAll || requested.has(name) || (wantBoth && (name === 'instagram' || name === 'linkedin'));

  if (args.dryRun) {
    console.log('[SOCIAL DRY-RUN] Skipping API writes.');
    console.log(`[SOCIAL DRY-RUN] Slug=${post.slug} Theme=${post.theme} Slot=${post.slotNumber} (${post.regionLabel})`);
    console.log(`[SOCIAL DRY-RUN] CDN image_url=${args.imageUrl || '(not provided)'}`);
    return;
  }

  const results = [];
  const errors = [];

  if (want('instagram')) {
    const igToken = (process.env.IG_ACCESS_TOKEN || '').trim();
    const igUserId = (process.env.IG_USER_ID || '').trim();
    const igHost = (process.env.IG_API_HOST || '').trim();
    const inferredHost = resolveInstagramGraphHost(igToken, igHost);
    if (!igToken) {
      const skipMsg = 'Instagram skipped: IG_ACCESS_TOKEN not configured.';
      if (args.requireConfigured && args.platform === 'instagram') errors.push(skipMsg);
      else console.log(`[SOCIAL] ${skipMsg}`);
    } else if (!igUserId && inferredHost !== 'graph.instagram.com') {
      const skipMsg = 'Instagram skipped: IG_USER_ID not configured.';
      if (args.requireConfigured && args.platform === 'instagram') errors.push(skipMsg);
      else console.log(`[SOCIAL] ${skipMsg}`);
    } else if (!args.imageUrl && !args.videoUrl) {
      errors.push('Instagram failed: --image-url or --video-url is required.');
    } else {
      try {
        const res = await publishToInstagram({
          accessToken: igToken,
          igUserId,
          imageUrl: args.imageUrl,
          videoUrl: args.videoUrl,
          caption: post.instagramCaption,
          graphVersion: process.env.IG_GRAPH_VERSION || 'v21.0',
          graphHost: igHost,
        });
        console.log(`[SOCIAL] Published Instagram ${res.mediaType} post ${res.postId} (via ${inferredHost})`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('threads')) {
    const thToken = (process.env.THREADS_ACCESS_TOKEN || '').trim();
    const thUserId = (process.env.THREADS_USER_ID || '').trim();
    if (!thToken) {
      console.log('[SOCIAL] Skipping Threads: THREADS_ACCESS_TOKEN not configured.');
    } else {
      try {
        const res = await publishToThreads({
          accessToken: thToken,
          threadsUserId: thUserId,
          text: post.threadsText || post.shortPostText || `${post.title}\n\n${post.url}`,
          imageUrl: args.imageUrl,
          videoUrl: args.videoUrl,
        });
        console.log(`[SOCIAL] Published Threads post ${res.postId}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('pinterest')) {
    const pinToken = (process.env.PINTEREST_ACCESS_TOKEN || '').trim();
    const pinBoard = (process.env.PINTEREST_BOARD_ID || '').trim();
    if (!pinToken || !pinBoard) {
      console.log('[SOCIAL] Skipping Pinterest: PINTEREST_ACCESS_TOKEN / PINTEREST_BOARD_ID not configured.');
    } else if (!args.imageUrl) {
      errors.push('Pinterest failed: --image-url is required.');
    } else {
      try {
        const res = await publishToPinterest({
          accessToken: pinToken,
          boardId: pinBoard,
          title: post.pinTitle || post.title,
          description: post.pinDescription || post.description || post.shortPostText,
          link: post.url,
          imageUrl: args.imageUrl,
          altText: post.altText || `${post.title} — ${post.url}`,
          apiBaseUrl: process.env.PINTEREST_API_BASE || 'https://api.pinterest.com',
        });
        console.log(`[SOCIAL] Published Pinterest pin ${res.pinId}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('linkedin')) {
    const liToken = (process.env.LINKEDIN_ACCESS_TOKEN || '').trim();
    if (!liToken) {
      console.log('[SOCIAL] Skipping LinkedIn: LINKEDIN_ACCESS_TOKEN not configured.');
    } else {
      try {
        const res = await publishToLinkedIn({
          accessToken: liToken,
          personUrn: process.env.LINKEDIN_PERSON_URN || '',
          imageBuffer,
          commentary: post.linkedinCaption,
          title: post.title,
          altText: post.altText || `${post.title} — ${post.url}`,
          apiVersion: process.env.LINKEDIN_API_VERSION || getRollingLinkedInVersion(),
        });
        console.log(`[SOCIAL] Published LinkedIn post ${res.postUrn} (API ${res.apiVersion})`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('bluesky')) {
    const bskyHandle = (process.env.BLUESKY_HANDLE || '').trim();
    const bskyPass = (process.env.BLUESKY_APP_PASSWORD || '').trim();
    if (!bskyHandle || !bskyPass) {
      console.log('[SOCIAL] Skipping Bluesky: BLUESKY_HANDLE / BLUESKY_APP_PASSWORD not configured.');
    } else {
      try {
        const res = await publishToBluesky({
          handle: bskyHandle,
          appPassword: bskyPass,
          imageBuffer,
          text: post.shortPostText || `${post.title}\n\n${post.url}`,
          altText: post.altText || `${post.title} — ${post.url}`,
        });
        console.log(`[SOCIAL] Published Bluesky post ${res.uri}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('mastodon')) {
    const mastToken = (process.env.MASTODON_ACCESS_TOKEN || '').trim();
    const mastInstance = (process.env.MASTODON_INSTANCE || 'https://mastodon.social').trim();
    if (!mastToken) {
      console.log('[SOCIAL] Skipping Mastodon: MASTODON_ACCESS_TOKEN not configured.');
    } else {
      try {
        const res = await publishToMastodon({
          instanceUrl: mastInstance,
          accessToken: mastToken,
          imageBuffer,
          status: post.shortPostText || `${post.title}\n\n${post.url}`,
          altText: post.altText || `${post.title} — ${post.url}`,
        });
        console.log(`[SOCIAL] Published Mastodon status ${res.url || res.id}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('telegram')) {
    const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const tgChat = (process.env.TELEGRAM_CHAT_ID || '').trim();
    if (!tgToken || !tgChat) {
      console.log('[SOCIAL] Skipping Telegram: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured.');
    } else {
      try {
        const res = await publishToTelegram({
          botToken: tgToken,
          chatId: tgChat,
          imageBuffer,
          caption: post.telegramCaption || `${post.title}\n\n${post.url}`,
          buttonUrl: post.url,
        });
        console.log(`[SOCIAL] Published Telegram message #${res.messageId}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  const shouldSyndicateArticleToday = post.slotNumber === 2 || requested.has('devto') || requested.has('hashnode');

  if (want('devto') && shouldSyndicateArticleToday) {
    const devtoKey = (process.env.DEVTO_API_KEY || '').trim();
    if (!devtoKey) {
      console.log('[SOCIAL] Skipping Dev.to: DEVTO_API_KEY not configured.');
    } else {
      try {
        const res = await publishToDevTo({
          apiKey: devtoKey,
          title: post.articleTitle || post.title,
          bodyMarkdown: post.articleMarkdown || `${post.description || ''}\n\n${post.url}`,
          canonicalUrl: post.url,
          tags: post.articleTags || ['privacy', 'webdev', 'productivity'],
          mainImageUrl: args.imageUrl || '',
        });
        console.log(`[SOCIAL] Dev.to result: ${JSON.stringify(res)}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('hashnode') && shouldSyndicateArticleToday) {
    const hnToken = (process.env.HASHNODE_TOKEN || '').trim();
    const hnPubId = (process.env.HASHNODE_PUBLICATION_ID || '').trim();
    if (!hnToken || !hnPubId) {
      console.log('[SOCIAL] Skipping Hashnode: HASHNODE_TOKEN / HASHNODE_PUBLICATION_ID not configured.');
    } else {
      try {
        const res = await publishToHashnode({
          token: hnToken,
          publicationId: hnPubId,
          title: post.articleTitle || post.title,
          contentMarkdown: post.articleMarkdown || `${post.description || ''}\n\n${post.url}`,
          canonicalUrl: post.url,
          tags: post.articleTags || ['privacy', 'webdev', 'productivity'],
          coverImageUrl: args.imageUrl || '',
        });
        console.log(`[SOCIAL] Published Hashnode post ${res.url || res.id}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (want('discord')) {
    const discordHook = (process.env.DISCORD_WEBHOOK_URL || '').trim();
    if (!discordHook) {
      console.log('[SOCIAL] Skipping Discord: DISCORD_WEBHOOK_URL not configured.');
    } else {
      try {
        const res = await publishToDiscord({
          webhookUrl: discordHook,
          title: post.title,
          description: post.description || post.shortPostText,
          url: post.url,
          imageUrl: args.imageUrl || '',
        });
        console.log('[SOCIAL] Published Discord webhook embed.');
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`One or more social publishes failed:\n- ${errors.join('\n- ')}`);
  }

  console.log(`[SOCIAL] Publish run complete (${results.length} platform action(s) succeeded).`);
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main().catch((err) => {
    console.error('[SOCIAL PUBLISH ERROR]', err);
    process.exit(1);
  });
}
