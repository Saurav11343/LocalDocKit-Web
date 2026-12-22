import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const TIMEZONE_SLOTS = {
  1: {
    id: 'apac',
    slotNumber: 1,
    regionLabel: 'India & APAC Morning',
    cronUtc: '30 3 * * *',
    audienceHint: '09:00 AM IST • 11:30 AM SGT',
    themeOffset: 0,
    slugs: [
      'compress-pdf-to-200kb',
      'join-front-back-id-card',
      'india-upsc-ssc-pan-photo-signature',
      'resize-photo-to-50kb',
      'signature-resize-20kb',
      'passport-photo-resizer',
      'australia-canada-china-visa-photo-resizer',
      'passport-photo-sheet-maker',
      'deskew-scanned-document',
      'bw-print-scan',
      'image-to-link',
      'static-qr-code-generator',
      'ai-pii-anonymizer',
      'office-metadata-scrubber',
      'blur-redact-id-card',
      'compress-pdf-to-1mb',
      'heic-to-jpg',
      'remove-image-background-offline',
      'whatsapp-sticker-maker',
      'pdf-to-word',
      'pdf-to-excel',
      'merge-pdf',
      'image-to-pdf',
      'xlsx-csv-json-converter',
      'pptx-to-pdf',
      'ocr-pdf-image-to-text',
      'mobile-document-scanner',
      'crop-clean-watermark',
    ],
  },
  2: {
    id: 'emea',
    slotNumber: 2,
    regionLabel: 'UK & Europe Workday',
    cronUtc: '30 10 * * *',
    audienceHint: '10:30 AM GMT • 11:30 AM CET • 04:00 PM IST',
    themeOffset: 1,
    slugs: [
      'uk-schengen-passport-photo-35x45mm',
      'remove-exif-gps-data',
      'private-zero-upload-pdf-studio',
      'protect-unlock-metadata-pdf',
      'pdf-converter',
      'a4-to-us-letter-pdf-converter',
      'compress-pdf-without-uploading',
      'compress-image-without-losing-quality',
      'resize-image-to-100kb',
      'merge-pdf-offline',
      'ocr-scanned-pdf-offline',
      'compare-pdf',
      'edit-pdf-text',
      'fill-annotate-pdf-offline',
      'split-pdf',
      'organize-watermark-pdf',
      'docx-markdown-to-pdf',
      'excel-to-pdf',
      'clean-spreadsheet',
      'extract-pptx-images',
      'pdf-to-images',
      'image-convert',
      'change-image-aspect-ratio-online',
      'telegram-sticker-maker',
    ],
  },
  3: {
    id: 'americas',
    slotNumber: 3,
    regionLabel: 'US & Americas Morning',
    cronUtc: '30 16 * * *',
    audienceHint: '11:30 AM EST • 08:30 AM PST • 10:00 PM IST',
    themeOffset: 2,
    slugs: [
      'us-passport-photo-2x2',
      'us-visa-ds160-photo-resizer',
      'uscis-pdf-compressor',
      'canada-passport-photo-50x70mm',
      'redact-ssn-tax-pdf-offline',
      'sign-pdf-w9-lease-contract',
      'us-letter-pdf-converter',
      'compress-pdf-under-2mb',
      'compress-pdf-under-5mb',
      'iphone-heic-to-jpg-offline',
      'instagram-4x5-1080x1350-reels-resizer',
      'youtube-thumbnail-16x9-resizer-under-2mb',
      'sign-pdf',
      'redact-pdf',
      'crop-flatten-pdf',
      'nup-pdf-print-sheet',
      'page-collage-composer',
      'png-to-ico-favicon',
      'offline-zip-extractor-creator',
      'pdf-to-text',
      'resize-image',
      'compress-pdf',
      'handwritten-sheet-to-excel',
      'discord-emote-maker',
      'whatsapp-gif-maker',
    ],
  },
};

export const VISUAL_THEMES = ['obsidian', 'editorial', 'split', 'spec'];

const CATEGORY_HASHTAGS = {
  pdf: [
    '#pdf',
    '#pdftools',
    '#compresspdf',
    '#documentmanagement',
    '#paperless',
    '#privacy',
    '#offline',
    '#productivity',
    '#workflow',
    '#localdockit',
  ],
  image: [
    '#passportphoto',
    '#imageresizer',
    '#phototools',
    '#privacyfirst',
    '#visaphoto',
    '#offline',
    '#heic',
    '#productivity',
    '#webtools',
    '#localdockit',
  ],
  doc: [
    '#pdftoword',
    '#documentconverter',
    '#docx',
    '#ocr',
    '#privacy',
    '#offline',
    '#remoteWork',
    '#productivity',
    '#digitaltools',
    '#localdockit',
  ],
  excel: [
    '#excel',
    '#spreadsheets',
    '#xlsx',
    '#csv',
    '#dataworkflow',
    '#privacy',
    '#offline',
    '#productivity',
    '#officetools',
    '#localdockit',
  ],
  ppt: [
    '#powerpoint',
    '#pptx',
    '#presentations',
    '#pdfconverter',
    '#privacy',
    '#offline',
    '#productivity',
    '#officetools',
    '#studyhacks',
    '#localdockit',
  ],
};

const REGION_HASHTAGS = {
  apac: ['#india', '#upsc', '#ssc', '#digitalindia', '#govtexam'],
  emea: ['#uk', '#schengen', '#gdpr', '#europe', '#dataprivacy'],
  americas: ['#uscis', '#uspassport', '#smallbusiness', '#taxseason', '#privacytech'],
};

const HOOK_TEMPLATES = [
  (item) => `Stop uploading private files just to finish: ${cleanHeadline(item.h1)}.`,
  (item) => `Need "${cleanHeadline(item.h1)}" without sending your documents to a random server?`,
  (item) => `Every file stays strictly inside your browser RAM: ${cleanHeadline(item.h1)}.`,
  (item) => `Quick privacy upgrade for daily paperwork: ${cleanHeadline(item.h1)}.`,
];

export function cleanHeadline(h1 = '') {
  return String(h1)
    .replace(/\s*\|\s*LocalDocKit.*$/i, '')
    .replace(/^Free\s+/i, '')
    .replace(/^Local\s+/i, '')
    .trim();
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function loadToolCatalog(explicitPath) {
  const candidates = [
    explicitPath,
    path.resolve(__dirname, 'catalog.json'),
    path.resolve(__dirname, '../../src/config/seoRoutesData.json'),
  ].filter(Boolean);

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return parsed.filter((entry) => entry && entry.slug);
    }
  }
  throw new Error(`Could not locate tool catalog JSON in: ${candidates.join(', ')}`);
}

export function getDayOfYearUtc(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const current = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor((current - start) / 86_400_000);
}

export function getTimezoneSlot(slotInput, date = new Date()) {
  if (slotInput === 1 || slotInput === '1' || slotInput === 'apac') return TIMEZONE_SLOTS[1];
  if (slotInput === 2 || slotInput === '2' || slotInput === 'emea') return TIMEZONE_SLOTS[2];
  if (slotInput === 3 || slotInput === '3' || slotInput === 'americas') return TIMEZONE_SLOTS[3];

  const utcHour = date.getUTCHours();
  if (utcHour < 7) return TIMEZONE_SLOTS[1];
  if (utcHour < 13) return TIMEZONE_SLOTS[2];
  return TIMEZONE_SLOTS[3];
}

export function selectSlotCatalogItem(catalog, { slot, date = new Date(), slugOverride = '' } = {}) {
  if (slugOverride) {
    const match = catalog.find((item) => item.slug === slugOverride);
    if (!match) {
      throw new Error(`Slug override "${slugOverride}" not found in catalog.`);
    }
    return {
      item: match,
      indexInSlot: 0,
      dayOfYear: getDayOfYearUtc(date),
    };
  }

  const dayOfYear = getDayOfYearUtc(date);
  const bySlug = new Map(catalog.map((item) => [item.slug, item]));
  const availableSlugs = slot.slugs.filter((slug) => bySlug.has(slug));
  const pool = availableSlugs.length > 0 ? availableSlugs : catalog.map((item) => item.slug);
  const indexInSlot = dayOfYear % pool.length;
  return {
    item: bySlug.get(pool[indexInSlot]),
    indexInSlot,
    dayOfYear,
  };
}

export function buildHashtags({ category = 'pdf', regionId = 'apac', maxCount = 15, lowercaseOnly = false }) {
  const catTags = CATEGORY_HASHTAGS[category] || CATEGORY_HASHTAGS.pdf;
  const regTags = REGION_HASHTAGS[regionId] || REGION_HASHTAGS.apac;
  const merged = [];
  const seen = new Set();

  for (const tag of [...catTags.slice(0, 6), ...regTags, ...catTags.slice(6)]) {
    const normalized = lowercaseOnly ? tag.toLowerCase() : tag;
    if (!seen.has(normalized.toLowerCase())) {
      seen.add(normalized.toLowerCase());
      merged.push(normalized);
    }
    if (merged.length >= maxCount) break;
  }
  return merged;
}

export function extractHighlightBadges(item) {
  const text = `${item.h1} ${item.description}`.toLowerCase();
  const badges = [];
  if (/\b200\s*kb\b/i.test(text)) badges.push('200 KB Cap');
  if (/\b50\s*kb\b/i.test(text)) badges.push('50 KB Fit');
  if (/\b20\s*kb\b/i.test(text)) badges.push('20 KB Sign');
  if (/\b100\s*kb\b/i.test(text)) badges.push('< 100 KB');
  if (/\b300\s*dpi\b/i.test(text)) badges.push('300 DPI');
  if (/\b2[x×]2\b/i.test(text)) badges.push('2×2 in');
  if (/\b35[x×]45\b/i.test(text)) badges.push('35×45 mm');
  if (/\baes-?256\b/i.test(text)) badges.push('AES-256');
  if (/\bheic\b/i.test(text)) badges.push('iPhone HEIC');
  if (/\bocr\b/i.test(text)) badges.push('Local OCR');
  if (/\bexif\b|\bgps\b/i.test(text)) badges.push('GPS Stripped');

  const defaults = ['0 KB Uploaded', 'Works Offline', 'Browser & Android'];
  for (const fallback of defaults) {
    if (badges.length >= 3) break;
    if (!badges.includes(fallback)) badges.push(fallback);
  }
  return badges.slice(0, 3);
}

export function renderCardHtml(payload) {
  const {
    theme,
    headline,
    subtitle,
    categoryLabel,
    urlPath,
    steps,
    badges,
    regionLabel,
  } = payload;

  const safeTitle = escapeHtml(headline);
  const safeSub = escapeHtml(subtitle);
  const safeCat = escapeHtml(categoryLabel.toUpperCase());
  const safeUrl = escapeHtml(urlPath);
  const safeRegion = escapeHtml(regionLabel);
  const safeSteps = steps.slice(0, 3).map((s) => escapeHtml(s));
  const safeBadges = badges.slice(0, 3).map((b) => escapeHtml(b));

  const sharedStyles = `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 1080px;
      height: 1350px;
      overflow: hidden;
      font-family: Inter, "Segoe UI", "Liberation Sans", "DejaVu Sans", system-ui, -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .canvas {
      width: 1080px;
      height: 1350px;
      padding: 68px 72px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 16px;
      font-weight: 800;
      font-size: 30px;
      letter-spacing: -0.5px;
    }
    .brand-mark {
      width: 52px;
      height: 52px;
      border-radius: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 26px;
      font-weight: 900;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 12px 22px;
      border-radius: 999px;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.4px;
    }
    .badges {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
    }
    .badge {
      padding: 11px 20px;
      border-radius: 14px;
      font-size: 21px;
      font-weight: 700;
    }
    .headline {
      margin: 0;
      font-size: 58px;
      line-height: 1.1;
      font-weight: 900;
      letter-spacing: -1.6px;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .subtitle {
      margin: 0;
      font-size: 28px;
      line-height: 1.42;
      font-weight: 500;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .steps {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .step-row {
      display: flex;
      align-items: center;
      gap: 18px;
      padding: 20px 24px;
      border-radius: 20px;
      font-size: 23px;
      line-height: 1.35;
      font-weight: 600;
    }
    .step-num {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      font-weight: 900;
      flex-shrink: 0;
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      padding: 24px 30px;
      border-radius: 24px;
    }
    .footer-meta {
      min-width: 0;
      flex: 1;
    }
    .footer-url {
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .footer-cta {
      padding: 13px 24px;
      border-radius: 14px;
      font-size: 21px;
      font-weight: 800;
      flex-shrink: 0;
      white-space: nowrap;
    }
  `;

  if (theme === 'editorial') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      ${sharedStyles}
      .canvas {
        background: radial-gradient(circle at 90% 8%, #ccfbf1 0%, #f8fafc 44%, #e2e8f0 100%);
        color: #0f172a;
      }
      .brand-mark { background: #0f766e; color: #ffffff; }
      .pill { background: #ffffff; border: 2px solid #99f6e4; color: #0f766e; }
      .badge { background: #0f172a; color: #f8fafc; }
      .subtitle { color: #334155; }
      .step-row { background: #ffffff; border: 2px solid #cbd5e1; color: #0f172a; box-shadow: 0 8px 24px rgba(15,23,42,0.05); }
      .step-num { background: #ccfbf1; color: #0f766e; }
      .footer { background: #0f172a; color: #ffffff; }
      .footer-cta { background: #14b8a6; color: #042f2e; }
    </style></head><body><div class="canvas">
      <div class="topbar">
        <div class="brand"><div class="brand-mark">L</div><span>LocalDocKit</span></div>
        <div class="pill">${safeCat} • ZERO UPLOADS</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:26px;">
        <div class="badges">${safeBadges.map((b) => `<div class="badge">${b}</div>`).join('')}</div>
        <h1 class="headline">${safeTitle}</h1>
        <p class="subtitle">${safeSub}</p>
      </div>
      <div class="steps">
        ${safeSteps.map((s, i) => `<div class="step-row"><div class="step-num">${i + 1}</div><div>${s}</div></div>`).join('')}
      </div>
      <div class="footer">
        <div class="footer-meta">
          <div style="font-size:17px;color:#94a3b8;font-weight:700;margin-bottom:4px;">FREE OFFLINE STUDIO • ${safeRegion}</div>
          <div class="footer-url">${safeUrl}</div>
        </div>
        <div class="footer-cta">Try Free Now →</div>
      </div>
    </div></body></html>`;
  }

  if (theme === 'split') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      ${sharedStyles}
      .canvas {
        background: linear-gradient(160deg, #090d16 0%, #111827 55%, #064e3b 100%);
        color: #f8fafc;
      }
      .brand-mark { background: #10b981; color: #022c22; }
      .pill { background: rgba(16,185,129,0.16); border: 1.5px solid rgba(52,211,153,0.45); color: #6ee7b7; }
      .subtitle { color: #cbd5e1; }
      .compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
      .card-bad {
        background: rgba(127, 29, 29, 0.28);
        border: 2px solid rgba(248, 113, 113, 0.35);
        border-radius: 26px;
        padding: 28px;
        display: flex; flex-direction: column; gap: 14px;
      }
      .card-good {
        background: rgba(6, 95, 70, 0.38);
        border: 2px solid rgba(52, 211, 153, 0.55);
        border-radius: 26px;
        padding: 28px;
        display: flex; flex-direction: column; gap: 14px;
      }
      .card-tag { font-size: 18px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; }
      .card-line { font-size: 22px; line-height: 1.38; font-weight: 600; }
      .footer { background: rgba(255,255,255,0.08); border: 1.5px solid rgba(255,255,255,0.16); }
      .footer-cta { background: #10b981; color: #022c22; }
    </style></head><body><div class="canvas">
      <div class="topbar">
        <div class="brand"><div class="brand-mark">L</div><span>LocalDocKit</span></div>
        <div class="pill">${safeCat} • PRIVACY CHECK</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:24px;">
        <h1 class="headline">${safeTitle}</h1>
        <p class="subtitle">${safeSub}</p>
      </div>
      <div class="compare-grid">
        <div class="card-bad">
          <div class="card-tag" style="color:#fca5a5;">✕ Typical Online Sites</div>
          <div class="card-line" style="color:#fecaca;">• Uploads sensitive docs to third-party servers</div>
          <div class="card-line" style="color:#fecaca;">• Slow upload + queue wait times</div>
          <div class="card-line" style="color:#fecaca;">• Daily caps or hidden paywalls</div>
        </div>
        <div class="card-good">
          <div class="card-tag" style="color:#6ee7b7;">✓ LocalDocKit Offline</div>
          <div class="card-line" style="color:#ecfdf5;">• 0 bytes leave your phone or laptop</div>
          <div class="card-line" style="color:#ecfdf5;">• Instant local RAM processing</div>
          <div class="card-line" style="color:#ecfdf5;">• ${safeBadges.join(', ')}</div>
        </div>
      </div>
      <div class="footer">
        <div class="footer-meta">
          <div style="font-size:17px;color:#a7f3d0;font-weight:700;margin-bottom:4px;">WORKS IN AIRPLANE MODE</div>
          <div class="footer-url">${safeUrl}</div>
        </div>
        <div class="footer-cta">Open Tool →</div>
      </div>
    </div></body></html>`;
  }

  if (theme === 'spec') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      ${sharedStyles}
      .canvas {
        background: linear-gradient(135deg, #1e1b4b 0%, #0f172a 58%, #0f766e 100%);
        color: #ffffff;
      }
      .brand-mark { background: #ffffff; color: #0f172a; }
      .pill { background: rgba(255,255,255,0.14); border: 1.5px solid rgba(255,255,255,0.28); color: #e2e8f0; }
      .spec-panel {
        background: rgba(255,255,255,0.96);
        color: #0f172a;
        border-radius: 30px;
        padding: 36px;
        display: flex;
        flex-direction: column;
        gap: 20px;
        box-shadow: 0 28px 64px rgba(0,0,0,0.38);
      }
      .spec-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
      }
      .spec-box {
        background: #f1f5f9;
        border: 2px solid #cbd5e1;
        border-radius: 18px;
        padding: 18px;
        text-align: center;
        font-size: 22px;
        font-weight: 800;
        color: #0f766e;
      }
      .subtitle { color: #cbd5e1; }
      .footer { background: #020617; border: 1.5px solid rgba(255,255,255,0.18); }
      .footer-cta { background: #2dd4bf; color: #042f2e; }
    </style></head><body><div class="canvas">
      <div class="topbar">
        <div class="brand"><div class="brand-mark">L</div><span>LocalDocKit</span></div>
        <div class="pill">SPEC SHEET • ${safeCat}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:22px;">
        <h1 class="headline">${safeTitle}</h1>
        <p class="subtitle">${safeSub}</p>
      </div>
      <div class="spec-panel">
        <div class="spec-row">${safeBadges.map((b) => `<div class="spec-box">${b}</div>`).join('')}</div>
        <div style="font-size:19px;font-weight:800;color:#475569;letter-spacing:0.6px;text-transform:uppercase;margin-top:6px;">3-Step Local Workflow</div>
        ${safeSteps
          .map(
            (s, i) => `<div style="display:flex;align-items:center;gap:16px;font-size:22px;font-weight:600;color:#0f172a;">
              <span style="width:36px;height:36px;border-radius:10px;background:#0f766e;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;flex-shrink:0;">${i + 1}</span>
              <span>${s}</span>
            </div>`,
          )
          .join('')}
      </div>
      <div class="footer">
        <div class="footer-meta">
          <div style="font-size:17px;color:#94a3b8;font-weight:700;margin-bottom:4px;">WEB PWA &amp; ANDROID APP</div>
          <div class="footer-url">${safeUrl}</div>
        </div>
        <div class="footer-cta">Run Locally →</div>
      </div>
    </div></body></html>`;
  }

  // Default: 'obsidian'
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${sharedStyles}
    .canvas {
      background: linear-gradient(145deg, #0b1120 0%, #0f172a 48%, #0d4a47 100%);
      color: #f8fafc;
    }
    .brand-mark { background: linear-gradient(135deg, #14b8a6, #2dd4bf); color: #042f2e; }
    .pill { background: rgba(20,184,166,0.16); border: 1.5px solid rgba(45,212,191,0.45); color: #5eead4; }
    .badge { background: rgba(255,255,255,0.1); border: 1.5px solid rgba(255,255,255,0.18); color: #e2e8f0; }
    .subtitle { color: #cbd5e1; }
    .step-row { background: rgba(15,23,42,0.72); border: 1.5px solid rgba(148,163,184,0.22); color: #f1f5f9; }
    .step-num { background: #14b8a6; color: #042f2e; }
    .footer { background: rgba(255,255,255,0.08); border: 1.5px solid rgba(255,255,255,0.18); }
    .footer-cta { background: #14b8a6; color: #042f2e; }
  </style></head><body><div class="canvas">
    <div class="topbar">
      <div class="brand"><div class="brand-mark">L</div><span>LocalDocKit</span></div>
      <div class="pill">100% CLIENT-SIDE • ${safeCat}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:24px;">
      <div class="badges">${safeBadges.map((b) => `<div class="badge">${b}</div>`).join('')}</div>
      <h1 class="headline">${safeTitle}</h1>
      <p class="subtitle">${safeSub}</p>
    </div>
    <div class="steps">
      ${safeSteps.map((s, i) => `<div class="step-row"><div class="step-num">${i + 1}</div><div>${s}</div></div>`).join('')}
    </div>
    <div class="footer">
      <div class="footer-meta">
        <div style="font-size:17px;color:#5eead4;font-weight:700;margin-bottom:4px;">0 BYTES SENT TO ANY SERVER • ${safeRegion}</div>
        <div class="footer-url">${safeUrl}</div>
      </div>
      <div class="footer-cta">Try Tool Free →</div>
    </div>
  </div></body></html>`;
}

export function buildSocialPostPayload({
  slotInput = 'auto',
  date = new Date(),
  slugOverride = '',
  catalogPath = '',
  siteUrl = 'https://localdockit.com',
} = {}) {
  const catalog = loadToolCatalog(catalogPath);
  const slot = getTimezoneSlot(slotInput, date);
  const { item, indexInSlot, dayOfYear } = selectSlotCatalogItem(catalog, {
    slot,
    date,
    slugOverride,
  });

  const baseSite = siteUrl.replace(/\/+$/, '');
  const fullUrl = `${baseSite}/${item.slug}`;
  const displayUrl = `${baseSite.replace(/^https?:\/\//, '')}/${item.slug}`;
  const headline = cleanHeadline(item.h1);
  const theme = VISUAL_THEMES[(dayOfYear + slot.themeOffset) % VISUAL_THEMES.length];
  const hook = HOOK_TEMPLATES[(dayOfYear + slot.slotNumber) % HOOK_TEMPLATES.length](item);
  const steps = Array.isArray(item.howToSteps) && item.howToSteps.length > 0
    ? item.howToSteps
    : [
        'Open the tool directly in any mobile or desktop browser.',
        'Drop, pick, or Ctrl+V your file onto the local Canvas stage.',
        'Download crisp processed output locally — 0 server uploads.',
      ];
  const badges = extractHighlightBadges(item);

  const linkedinTags = buildHashtags({
    category: item.category || 'pdf',
    regionId: slot.id,
    maxCount: 5,
    lowercaseOnly: false,
  });

  const instagramTags = buildHashtags({
    category: item.category || 'pdf',
    regionId: slot.id,
    maxCount: 14,
    lowercaseOnly: true,
  });

  const linkedinCaption = [
    hook,
    '',
    item.description,
    '',
    'How it works strictly inside your device memory:',
    ...steps.slice(0, 3).map((s) => `• ${s}`),
    '',
    `Try it free (no login, no uploads, works offline): ${fullUrl}`,
    '',
    linkedinTags.join(' '),
  ].join('\n');

  const instagramCaption = [
    `${headline}`,
    '',
    hook,
    '',
    ...steps.slice(0, 3).map((s, idx) => `${idx + 1}. ${s}`),
    '',
    `0 bytes uploaded. Works on desktop & mobile at localdockit.com/${item.slug}`,
    '(Link also in bio @localdockit)',
    '',
    instagramTags.join(' '),
  ].join('\n');

  const isoDate = date.toISOString().slice(0, 10).replace(/-/g, '');
  const imageFilename = `post-${isoDate}-slot${slot.slotNumber}-${item.slug}.jpg`;
  const videoFilename = `reel-${isoDate}-slot${slot.slotNumber}-${item.slug}.mp4`;

  const shortTags = buildHashtags({
    category: item.category || 'pdf',
    regionId: slot.id,
    maxCount: 3,
    lowercaseOnly: false,
  });

  const shortPostText = [
    headline,
    '',
    steps[0],
    '0 bytes uploaded • Runs in browser RAM & offline Android APK.',
    '',
    `${fullUrl} ${shortTags.join(' ')}`,
  ].join('\n');

  const threadsText = [
    headline,
    '',
    `${hook}`,
    '',
    `Run locally in browser RAM (0 uploads): ${fullUrl}`,
  ].join('\n');

  const pinTitle = `${headline} — 100% Offline, 0 Uploads`.slice(0, 100);
  const pinDescription = [
    item.description,
    '',
    ...steps.slice(0, 3).map((s, idx) => `${idx + 1}. ${s}`),
    '',
    `Free offline tool (${fullUrl}) ${shortTags.join(' ')}`,
  ]
    .join('\n')
    .slice(0, 800);

  const altText = `${headline} — 3-step zero-upload workflow card for ${fullUrl}`;

  const rawCategoryTag = String(item.category || 'pdf')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const articleTags = Array.from(
    new Set(['privacy', 'webdev', 'productivity', rawCategoryTag].filter(Boolean)),
  ).slice(0, 4);

  const articleTitle = `${headline} Without Uploading Sensitive Files (100% Client-Side)`;
  const articleMarkdown = [
    `Most online file converters upload your documents to remote servers, put them in queues, and hit you with 2-file daily limits.`,
    '',
    `**${headline}** in [LocalDocKit](${fullUrl}) runs **100% locally inside browser memory (RAM)** using WebAssembly and HTML5 Canvas—so **0 bytes ever leave your device**.`,
    '',
    `## How It Works Locally (${displayUrl})`,
    '',
    ...steps.map((s, idx) => `${idx + 1}. ${s}`),
    '',
    '## Verify Privacy Yourself',
    '- Open Chrome/Edge DevTools (`F12`) -> **Network** tab -> filter XHR/Fetch while processing: **0 upload requests**.',
    '- Switch on **Airplane Mode** once loaded: exports keep working seamlessly offline.',
    '',
    '## Available Platforms',
    `- **Web / PWA (Desktop & Mobile):** [${fullUrl}](${fullUrl})`,
    `- **All 78 Offline Tools:** [${baseSite}/guides](${baseSite}/guides)`,
    `- **Android APK / Play Store:** [${baseSite}/LocalDocKit.apk](${baseSite}/LocalDocKit.apk)`,
  ].join('\n');

  const telegramCaption = [
    `<b>${escapeHtml(headline)}</b>`,
    '',
    escapeHtml(hook),
    '',
    ...steps.slice(0, 3).map((s, idx) => `${idx + 1}. ${escapeHtml(s)}`),
    '',
    `0 bytes uploaded • Works offline on Web PWA &amp; Android`,
  ].join('\n');

  const html = renderCardHtml({
    theme,
    headline,
    subtitle: item.description,
    categoryLabel: item.category || 'studio',
    urlPath: displayUrl,
    steps,
    badges,
    regionLabel: slot.regionLabel.toUpperCase(),
  });

  const reelHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 540px; height: 960px; overflow: hidden;
      font-family: 'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, sans-serif;
      background: linear-gradient(155deg, #07191c 0%, #0d3338 55%, #064e3b 100%);
      color: #f8fafc; padding: 38px 32px;
      display: flex; flex-direction: column; justify-content: space-between; position: relative;
    }
    body::before {
      content: ''; position: absolute; inset: 0; pointer-events: none;
      background-image: radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px);
      background-size: 16px 16px;
    }
    .z { position: relative; z-index: 1; }
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(18px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulseBtn {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.03); }
    }
    .top { display: flex; align-items: center; justify-content: space-between; animation: fadeUp .5s ease-out both; }
    .brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 800; }
    .mark { width: 32px; height: 32px; border-radius: 9px; background: #14b8a6; color: #042f2e; display: flex; align-items: center; justify-content: center; font-weight: 900; }
    .pill { background: rgba(45,212,191,0.18); border: 1px solid rgba(94,234,212,0.45); color: #5eead4; font-size: 10px; font-weight: 800; padding: 6px 11px; border-radius: 999px; letter-spacing: .6px; }
    h1 { font-size: 36px; line-height: 1.08; font-weight: 900; letter-spacing: -1px; margin-bottom: 12px; animation: fadeUp .65s .3s ease-out both; }
    .sub { font-size: 15px; line-height: 1.45; color: #cbd5e1; animation: fadeUp .65s .7s ease-out both; }
    .steps { display: flex; flex-direction: column; gap: 12px; margin-top: 22px; }
    .step { background: rgba(15,23,42,0.72); border: 1px solid rgba(148,163,184,0.28); border-radius: 16px; padding: 14px 16px; display: flex; align-items: flex-start; gap: 12px; font-size: 14.5px; line-height: 1.38; font-weight: 600; opacity: 0; }
    .s1 { animation: fadeUp .6s 1.3s ease-out forwards; }
    .s2 { animation: fadeUp .6s 2.2s ease-out forwards; }
    .s3 { animation: fadeUp .6s 3.1s ease-out forwards; }
    .num { width: 26px; height: 26px; border-radius: 8px; background: #14b8a6; color: #042f2e; font-weight: 900; font-size: 13px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .cta-card { background: #ffffff; color: #0f172a; border-radius: 20px; padding: 18px 20px; display: flex; flex-direction: column; gap: 8px; opacity: 0; animation: fadeUp .7s 4.0s ease-out forwards, pulseBtn 1.8s 4.9s ease-in-out infinite; }
    .cta-tag { font-size: 10px; font-weight: 800; color: #0f766e; letter-spacing: .7px; text-transform: uppercase; }
    .cta-url { font-size: 18px; font-weight: 900; word-break: break-word; }
    .cta-btn { background: #0f766e; color: #ffffff; border-radius: 10px; padding: 9px 14px; font-size: 13px; font-weight: 800; text-align: center; margin-top: 2px; }
  </style></head><body>
    <div class="top z"><div class="brand"><div class="mark">L</div><span>LocalDocKit</span></div><div class="pill">0 BYTES UPLOADED</div></div>
    <div class="z">
      <h1>${escapeHtml(headline)}</h1>
      <p class="sub">${escapeHtml(item.description)}</p>
      <div class="steps">
        ${steps.slice(0, 3).map((s, idx) => `<div class="step s${idx + 1}"><div class="num">${idx + 1}</div><div>${escapeHtml(s)}</div></div>`).join('')}
      </div>
    </div>
    <div class="cta-card z">
      <div class="cta-tag">100% Free • No Login • Works Offline</div>
      <div class="cta-url">${escapeHtml(displayUrl)}</div>
      <div class="cta-btn">Open Free on Web PWA &amp; Android →</div>
    </div>
  </body></html>`;

  return {
    slug: item.slug,
    category: item.category || 'pdf',
    slotNumber: slot.slotNumber,
    slotId: slot.id,
    regionLabel: slot.regionLabel,
    theme,
    indexInSlot,
    dayOfYear,
    title: headline,
    description: item.description,
    url: fullUrl,
    imageFilename,
    videoFilename,
    width: 1080,
    height: 1350,
    badges,
    altText,
    shortPostText,
    threadsText,
    pinTitle,
    pinDescription,
    telegramCaption,
    articleTitle,
    articleMarkdown,
    articleTags,
    linkedinCaption,
    instagramCaption,
    linkedinTags,
    instagramTags,
    html,
    reelHtml,
  };
}
