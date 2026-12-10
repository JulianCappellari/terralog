# SECURITY

Local-first: no accounts, no backend, no telemetry. User data lives only in the browser (IndexedDB).

## Implemented (verified in `e2e-prod/pwa.spec.ts` on the production build)
- CSP in `next.config.ts`: `default-src 'self'`, no `unsafe-eval` in production, `frame-ancestors 'none'`, `object-src 'none'`; the only external origin allowed is `api.maptiler.com` (optional key). `unsafe-inline` for scripts/styles is required by Next's bootstrap and the theme hint script (nonce-based CSP is a possible hardening).
- Headers: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (camera/mic/geolocation/payment off), `X-Frame-Options`, `X-Powered-By` removed.
- Inputs validated with Zod (forms, backup restore is atomic and validated). Photos: type allow-list, size/count limits, SVG rejected, re-encoded so EXIF/GPS is dropped; GPS only a private suggestion.
- Passport SVG text is escaped. Service worker caches same-origin GET only; third-party tiles are never cached.
- No secrets in the repo; `.env.example` has placeholders only. `NEXT_PUBLIC_*` values are public by design (restrict the MapTiler key by domain).

## Not done / limits
- No dependency audit run (`pnpm audit` NOT_RUN); no pen test. JSON backups are unencrypted. Phase 4 (auth, RLS) not started.
