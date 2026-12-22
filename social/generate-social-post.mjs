import { chromium } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSocialPostPayload, loadToolCatalog } from './social-content.mjs';

function parseArgs(argv) {
  const args = {
    slot: 'auto',
    outDir: path.resolve(process.cwd(), 'social-out'),
    slug: '',
    catalog: '',
    date: '',
    siteUrl: 'https://localdockit.com',
    exportCatalog: '',
    withVideo: false,
  };

  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const [key, ...rest] = raw.slice(2).split('=');
    const val = rest.join('=');
    if (key === 'slot') args.slot = val || 'auto';
    else if (key === 'out-dir') args.outDir = path.resolve(process.cwd(), val);
    else if (key === 'slug') args.slug = val;
    else if (key === 'catalog') args.catalog = val;
    else if (key === 'date') args.date = val;
    else if (key === 'site-url') args.siteUrl = val;
    else if (key === 'export-catalog') args.exportCatalog = path.resolve(process.cwd(), val);
    else if (key === 'with-video') args.withVideo = val !== 'false';
  }
  return args;
}

function hasFfmpeg() {
  return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
}

export async function generateSocialPost(options = {}) {
  const date = options.date ? new Date(options.date) : new Date();
  const payload = buildSocialPostPayload({
    slotInput: options.slot || 'auto',
    date,
    slugOverride: options.slug || '',
    catalogPath: options.catalog || '',
    siteUrl: options.siteUrl || 'https://localdockit.com',
  });

  const outDir = options.outDir || path.resolve(process.cwd(), 'social-out');
  fs.mkdirSync(outDir, { recursive: true });

  const imagePath = path.join(outDir, payload.imageFilename);
  const metadataPath = path.join(outDir, 'post.json');

  let videoPath = null;
  const browser = await chromium.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: payload.width, height: payload.height },
      deviceScaleFactor: 1,
    });
    await page.setContent(payload.html, { waitUntil: 'load' });
    await page.screenshot({
      path: imagePath,
      type: 'jpeg',
      quality: 92,
    });
    await page.close();

    if (options.withVideo && payload.reelHtml && hasFfmpeg()) {
      const rawDir = path.join(outDir, '_video_raw');
      fs.mkdirSync(rawDir, { recursive: true });
      const vCtx = await browser.newContext({
        viewport: { width: 540, height: 960 },
        deviceScaleFactor: 2,
        recordVideo: { dir: rawDir, size: { width: 540, height: 960 } },
      });
      const vPage = await vCtx.newPage();
      await vPage.setContent(payload.reelHtml, { waitUntil: 'load' });
      await vPage.waitForTimeout(6400);
      const videoHandle = vPage.video();
      await vCtx.close();
      const recordedWebm = videoHandle ? await videoHandle.path() : '';
      if (recordedWebm && fs.existsSync(recordedWebm)) {
        const targetMp4 = path.join(outDir, payload.videoFilename);
        execFileSync(
          'ffmpeg',
          [
            '-y',
            '-i',
            recordedWebm,
            '-vf',
            'scale=1080:1920:flags=lanczos',
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-movflags',
            '+faststart',
            targetMp4,
          ],
          { stdio: 'ignore' },
        );
        if (fs.existsSync(targetMp4)) {
          videoPath = targetMp4;
        }
      }
      fs.rmSync(rawDir, { recursive: true, force: true });
    }
  } finally {
    await browser.close();
  }

  const { html: _omitHtml, reelHtml: _omitReelHtml, ...metadata } = payload;
  const outputRecord = {
    ...metadata,
    generatedAt: new Date().toISOString(),
    imagePath,
    imageBytes: fs.statSync(imagePath).size,
    videoPath,
    videoBytes: videoPath ? fs.statSync(videoPath).size : 0,
  };
  fs.writeFileSync(metadataPath, JSON.stringify(outputRecord, null, 2) + '\n', 'utf8');
  return outputRecord;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.exportCatalog) {
    const entries = loadToolCatalog(args.catalog).map((item) => ({
      slug: item.slug,
      category: item.category,
      h1: item.h1,
      description: item.description,
      howToSteps: Array.isArray(item.howToSteps) ? item.howToSteps.slice(0, 3) : [],
    }));
    fs.mkdirSync(path.dirname(args.exportCatalog), { recursive: true });
    fs.writeFileSync(args.exportCatalog, JSON.stringify(entries, null, 2) + '\n', 'utf8');
    console.log(`[SOCIAL] Exported ${entries.length} catalog entries to ${args.exportCatalog}`);
    return;
  }

  const record = await generateSocialPost(args);
  console.log(
    `[SOCIAL] Generated slot ${record.slotNumber} (${record.regionLabel}, theme=${record.theme}): ${record.slug} -> ${record.imagePath} (${record.imageBytes} bytes)`,
  );
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  main().catch((err) => {
    console.error('[SOCIAL ERROR]', err);
    process.exit(1);
  });
}
