# LocalDocKit Zero-Upload Playwright Verifier (`MIT`)

Independent, open-source Playwright verification script enabling CISOs, IT admins, and developers to verify that **LocalDocKit** processes sensitive PDFs and images strictly in browser RAM with **zero file uploads** and works cleanly in **Airplane Mode (`context.setOffline(true)`)**.

## Quick Start (~30 Seconds)

```bash
git clone https://github.com/Saurav11343/LocalDocKit-Web
cd LocalDocKit-Web/verifier
npm install
npx playwright install chromium
npm run verify
```

### Custom Targets

- **Verify production:** `node verify-zero-upload.mjs --url=https://localdockit.com`
- **Verify self-hosted / air-gapped intranet URL:** `node verify-zero-upload.mjs --url=https://pdf.internal.corp`
- **Verify local built `dist/` folder directly:** `node verify-zero-upload.mjs --dist=../../app/dist`
- **Machine-readable CI JSON report:** `node verify-zero-upload.mjs --json`

## What This Script Audits

1. Intercepts every HTTP(S) `request` and WebSocket frame during active document workflows (`Compress PDF`, `Redact PDF`, and `Image Convert`).
2. Creates an in-memory PDF containing a canary marker (`CONFIDENTIAL_AUDIT_MARKER_999_00_1234`) and a sample PNG in RAM.
3. Asserts **0 bytes** of document payload, multipart data, binary buffers, or canary tokens appear in any outbound request URL, header, or body.
4. Enforces `navigator.serviceWorker` / cached Airplane Mode (`context.setOffline(true)`) and verifies offline processing finishes with **0 upload failures**.

## Additional Trust Resources

- **Live Security Center:** [https://localdockit.com/security](https://localdockit.com/security)
- **1-Page CISO Architecture Brief (PDF):** [https://localdockit.com/trust/localdockit-ciso-zero-upload-brief.pdf](https://localdockit.com/trust/localdockit-ciso-zero-upload-brief.pdf)
- **90-Second F12 Network + Airplane Mode Video:** [https://localdockit.com/trust/localdockit-zero-upload-90s-proof.webm](https://localdockit.com/trust/localdockit-zero-upload-90s-proof.webm)

## License

Licensed under the [MIT License](./LICENSE).
