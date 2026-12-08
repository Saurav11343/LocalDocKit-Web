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

export async function publishToInstagram({
  accessToken,
  igUserId,
  imageUrl,
  caption,
  graphVersion = 'v21.0',
  pollIntervalMs = 2500,
  maxPolls = 12,
  fetchImpl = fetch,
}) {
  if (!accessToken || !igUserId) {
    throw new Error('Missing IG_ACCESS_TOKEN or IG_USER_ID.');
  }
  if (!imageUrl || !/^https:\/\//i.test(imageUrl)) {
    throw new Error(`Instagram image_url must be a public HTTPS URL. Got: ${imageUrl}`);
  }

  const base = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(igUserId)}`;
  const createRes = await fetchImpl(`${base}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      image_url: imageUrl,
      caption,
      access_token: accessToken,
    }).toString(),
  });
  const createData = await parseJsonSafe(createRes);
  if (!createRes.ok || !createData.id) {
    const msg = createData?.error?.message || JSON.stringify(createData);
    throw new Error(`Instagram media container creation failed (${createRes.status}): ${msg}`);
  }

  const creationId = String(createData.id);
  for (let i = 0; i < maxPolls; i++) {
    const statusUrl = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`;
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
      access_token: accessToken,
    }).toString(),
  });
  const publishData = await parseJsonSafe(publishRes);
  if (!publishRes.ok || !publishData.id) {
    const msg = publishData?.error?.message || JSON.stringify(publishData);
    throw new Error(`Instagram media_publish failed (${publishRes.status}): ${msg}`);
  }

  return {
    platform: 'instagram',
    creationId,
    postId: String(publishData.id),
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

function parseArgs(argv) {
  const args = {
    meta: '',
    imageUrl: '',
    platform: 'both',
    dryRun: false,
  };
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const [key, ...rest] = raw.slice(2).split('=');
    const val = rest.join('=');
    if (key === 'meta') args.meta = path.resolve(process.cwd(), val);
    else if (key === 'image-url') args.imageUrl = val;
    else if (key === 'platform') args.platform = (val || 'both').toLowerCase();
    else if (key === 'dry-run') args.dryRun = val !== 'false';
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

  const wantIg = args.platform === 'both' || args.platform === 'instagram';
  const wantLi = args.platform === 'both' || args.platform === 'linkedin';

  if (args.dryRun) {
    console.log('[SOCIAL DRY-RUN] Skipping API writes.');
    console.log(`[SOCIAL DRY-RUN] Slug=${post.slug} Theme=${post.theme} Slot=${post.slotNumber} (${post.regionLabel})`);
    console.log(`[SOCIAL DRY-RUN] Instagram image_url=${args.imageUrl || '(not provided)'}`);
    return;
  }

  const results = [];
  const errors = [];

  if (wantIg) {
    const igToken = process.env.IG_ACCESS_TOKEN || '';
    const igUserId = process.env.IG_USER_ID || '';
    if (!igToken || !igUserId) {
      console.log('[SOCIAL] Skipping Instagram: IG_ACCESS_TOKEN or IG_USER_ID secret not configured yet.');
    } else if (!args.imageUrl) {
      errors.push('Instagram skipped/failed: --image-url is required for Instagram Graph API.');
    } else {
      try {
        const res = await publishToInstagram({
          accessToken: igToken,
          igUserId,
          imageUrl: args.imageUrl,
          caption: post.instagramCaption,
          graphVersion: process.env.IG_GRAPH_VERSION || 'v21.0',
        });
        console.log(`[SOCIAL] Published Instagram post ${res.postId}`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (wantLi) {
    const liToken = process.env.LINKEDIN_ACCESS_TOKEN || '';
    if (!liToken) {
      console.log('[SOCIAL] Skipping LinkedIn: LINKEDIN_ACCESS_TOKEN secret not configured yet.');
    } else {
      try {
        const res = await publishToLinkedIn({
          accessToken: liToken,
          personUrn: process.env.LINKEDIN_PERSON_URN || '',
          imageBuffer,
          commentary: post.linkedinCaption,
          title: post.title,
          altText: `${post.title} — ${post.url}`,
          apiVersion: process.env.LINKEDIN_API_VERSION || getRollingLinkedInVersion(),
        });
        console.log(`[SOCIAL] Published LinkedIn post ${res.postUrn} (API ${res.apiVersion})`);
        results.push(res);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`One or more social publishes failed:\n- ${errors.join('\n- ')}`);
  }

  console.log(`[SOCIAL] Publish run complete (${results.length} platform(s) succeeded).`);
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
