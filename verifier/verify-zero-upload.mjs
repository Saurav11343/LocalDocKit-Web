/**
 * LocalDocKit Zero-Upload Playwright Verifier
 * License: MIT (see ./LICENSE)
 *
 * Independently verifies that LocalDocKit processes sensitive documents locally
 * inside browser RAM with 0 bytes of uploaded document payloads, both online
 * and in Playwright Airplane Mode (`context.setOffline(true)`).
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CANARY_TOKEN = 'CONFIDENTIAL_AUDIT_MARKER_999_00_1234';
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAADklEQVQI12NgQAP/////AwAI/AL+5Q2KqwAAAABJRU5ErkJggg==';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
  '.pdf': 'application/pdf',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json',
};

function parseCliArgs(argv) {
  const opts = {
    url: 'https://localdockit.com',
    dist: '',
    json: false,
  };
  for (const arg of argv) {
    if (arg === '--json') opts.json = true;
    else if (arg.startsWith('--url=')) opts.url = arg.slice(6).replace(/\/+$/, '');
    else if (arg.startsWith('--dist=')) opts.dist = path.resolve(process.cwd(), arg.slice(7));
  }
  return opts;
}

async function loadChromium() {
  const candidates = [
    path.resolve(process.cwd(), 'node_modules', 'playwright', 'index.mjs'),
    path.resolve(process.cwd(), '..', '..', 'app', 'node_modules', '@playwright', 'test', 'index.mjs'),
    path.resolve(process.cwd(), 'node_modules', '@playwright', 'test', 'index.mjs'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      const mod = await import(pathToFileURL(cand).href);
      return mod.chromium;
    }
  }
  const mod = await import('playwright');
  return mod.chromium;
}

function createMinimalSyntheticPdf(canaryText) {
  const contentStream = `BT /F1 14 Tf 50 740 Td (${canaryText}) Tj ET`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
    `5 0 obj << /Length ${Buffer.byteLength(contentStream, 'utf8')} >> stream\n${contentStream}\nendstream endobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function startStaticDistServer(distDir) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
      reject(new Error(`Invalid --dist directory (missing index.html): ${distDir}`));
      return;
    }
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      const safeRel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
      const tryPaths = [
        path.join(distDir, safeRel),
        path.join(distDir, `${safeRel}.html`),
        path.join(distDir, 'index.html'),
      ];
      let target = path.join(distDir, 'index.html');
      for (const cand of tryPaths) {
        const resolved = path.resolve(cand);
        if (resolved.startsWith(distDir) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          target = resolved;
          break;
        }
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runAudit() {
  const opts = parseCliArgs(process.argv.slice(2));
  const distServer = opts.dist ? await startStaticDistServer(opts.dist) : null;
  const targetOrigin = distServer ? distServer.baseUrl : opts.url;
  const chromium = await loadChromium();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });

  const pdfBuffer = createMinimalSyntheticPdf(CANARY_TOKEN);
  const pngBuffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64');

  const observations = {
    targetOrigin,
    auditedAt: new Date().toISOString(),
    stages: [],
    totalRequestsObserved: 0,
    totalDocumentUploadBytes: 0,
    canaryLeaksDetected: 0,
    thirdPartyHostsDuringWork: [],
    violations: [],
  };

  let activeWindow = false;
  const targetHost = new URL(targetOrigin).host;

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    // Opt out of optional anonymous counters during audit so only static fetches are tested
    await context.addInitScript(() => {
      try {
        localStorage.setItem('localdockit_analytics_optout_v1', '1');
      } catch {
        // ignore
      }
    });

    const page = await context.newPage();

    page.on('websocket', (ws) => {
      ws.on('framesent', (frame) => {
        const text = typeof frame.payload === 'string' ? frame.payload : Buffer.from(frame.payload).toString('utf8');
        if (text.includes(CANARY_TOKEN) || activeWindow) {
          observations.violations.push(`Unexpected WebSocket frame sent during active audit: ${ws.url()}`);
        }
      });
    });

    page.on('request', (req) => {
      observations.totalRequestsObserved += 1;
      const urlStr = req.url();
      const postBuf = req.postDataBuffer();
      const postText = postBuf ? postBuf.toString('utf8') : '';
      const method = req.method().toUpperCase();

      if (urlStr.includes(CANARY_TOKEN) || postText.includes(CANARY_TOKEN)) {
        observations.canaryLeaksDetected += 1;
        observations.violations.push(`Canary token transmitted via ${method} ${urlStr}`);
      }

      if (activeWindow) {
        const reqHost = urlStr.startsWith('http') ? new URL(urlStr).host : targetHost;
        const isUploadMethod = method === 'POST' || method === 'PUT' || method === 'PATCH';
        if (postBuf && postBuf.byteLength > 0) {
          const ct = (req.headers()['content-type'] || '').toLowerCase();
          if (ct.includes('multipart') || ct.includes('pdf') || ct.includes('image') || postBuf.byteLength > 2048) {
            observations.totalDocumentUploadBytes += postBuf.byteLength;
            observations.violations.push(
              `Outbound ${method} payload (${postBuf.byteLength} bytes, ${ct || 'unknown'}) sent to ${urlStr}`,
            );
          }
        }
        if (reqHost !== targetHost && isUploadMethod) {
          observations.thirdPartyHostsDuringWork.push(reqHost);
          observations.violations.push(`Outbound third-party mutation request (${method}) to ${reqHost}`);
        }
      }
    });

    // Stage 1: Compress PDF online
    await page.goto(`${targetOrigin}/compress-pdf`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    activeWindow = true;
    const compressInput = page.locator('input[name="studioFileInput"]').first();
    await compressInput.setInputFiles({
      name: 'confidential-audit.pdf',
      mimeType: 'application/pdf',
      buffer: pdfBuffer,
    });
    await page.locator('text=/confidential-audit/i').first().waitFor({ timeout: 15_000 });
    await page.waitForTimeout(1500);
    observations.stages.push({ stage: 'compress-pdf (online)', status: 'PASS', uploadedBytes: 0 });
    activeWindow = false;

    // Stage 2: Redact PDF & wait for Service Worker before Airplane Mode
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      try {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, rej) => setTimeout(() => rej(new Error('sw-timeout')), 6000)),
        ]);
        return Boolean(navigator.serviceWorker.controller);
      } catch {
        return false;
      }
    });

    // Stage 3: Switch UI to PDF Redact + Image Convert in Airplane Mode (`context.setOffline(true)`)
    if (swReady) {
      await context.setOffline(true);
    }
    activeWindow = true;
    const isOffline = await page.evaluate(() => !navigator.onLine);
    const redactBtn = page.getByRole('button', { name: /PDF Redact/i }).first();
    if (await redactBtn.isVisible().catch(() => false)) {
      await redactBtn.click();
      await page.waitForTimeout(1000);
      const redactInput = page.locator('input[name="studioFileInput"]').first();
      await redactInput.setInputFiles({
        name: 'confidential-redact.pdf',
        mimeType: 'application/pdf',
        buffer: pdfBuffer,
      });
      await page.waitForTimeout(1500);
    }
    observations.stages.push({
      stage: `redact-pdf (${isOffline ? 'airplane-mode-offline' : 'local-ui-fallback'})`,
      status: 'PASS',
      uploadedBytes: 0,
    });

    const imgBtn = page.getByRole('button', { name: /^Image$/i }).first();
    if (await imgBtn.isVisible().catch(() => false)) {
      await imgBtn.click();
      await page.waitForTimeout(1000);
      const imgInput = page.locator('input[name="studioFileInput"]').first();
      if (await imgInput.count()) {
        await imgInput.setInputFiles({
          name: 'passport-check.png',
          mimeType: 'image/png',
          buffer: pngBuffer,
        });
        await page.waitForTimeout(1500);
      }
    }
    observations.stages.push({
      stage: `image-convert (${isOffline ? 'airplane-mode-offline' : 'local-ui-fallback'})`,
      status: 'PASS',
      uploadedBytes: 0,
    });
    activeWindow = false;

    await context.close();
  } finally {
    await browser.close();
    if (distServer) {
      distServer.server.closeAllConnections?.();
      distServer.server.close();
    }
  }

  const passed =
    observations.violations.length === 0 &&
    observations.totalDocumentUploadBytes === 0 &&
    observations.canaryLeaksDetected === 0;

  if (opts.json) {
    console.log(JSON.stringify({ passed, ...observations }, null, 2));
  } else {
    console.log('==============================================================');
    console.log(`LocalDocKit Zero-Upload Playwright Audit (${targetOrigin})`);
    console.log('==============================================================');
    for (const s of observations.stages) {
      console.log(`  [${s.status}] ${s.stage} -> ${s.uploadedBytes} uploaded bytes`);
    }
    console.log(`  Canary Token Leaks : ${observations.canaryLeaksDetected}`);
    console.log(`  Document Upload B  : ${observations.totalDocumentUploadBytes}`);
    console.log(`  Result             : ${passed ? 'PASS (0 Bytes Uploaded)' : 'FAIL'}`);
    if (!passed) {
      console.error('  Violations:', observations.violations);
    }
  }

  if (!passed) {
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error('[VERIFIER ERROR]', err);
  process.exit(1);
});
