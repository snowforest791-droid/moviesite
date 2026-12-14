# Flickverse R2 Upload Worker

Authenticated upload service for the existing Cloudflare R2 bucket `flickverseposter`. It supports poster images and subtitle text files. It does not replace Firebase or Firestore.

## Security

- Requires a signed-in Firebase user ID token.
- Verifies the Firebase RS256 signature and token claims.
- Accepts uploads only when token UID matches the `ADMIN_UID` Worker secret.
- R2 credentials are never exposed in website JavaScript.
- Poster types: JPEG, PNG, WebP, AVIF (maximum 10 MB).
- Subtitle types: SRT, VTT, ASS, SSA (maximum 5 MB, UTF-8 text).

## Deploy

From this `worker/` directory in PowerShell:

```powershell
npm install
npx wrangler login
npx wrangler deploy
```

The existing Worker secret is already configured in the deployed Cloudflare Worker. Do not change or re-enter it unless Cloudflare reports that it is missing.

## Use a custom domain (recommended)

The `workers.dev` hostname timed out from the current network. In Cloudflare Dashboard:

1. Open **Workers & Pages** and select `flickverse-r2-upload`.
2. Open **Settings** → **Domains & Routes**.
3. Select **Add** → **Custom Domain**.
4. Enter `upload.flickverseanimation.online` and confirm.
5. Wait until Cloudflare reports the custom domain is active.
6. Test `https://upload.flickverseanimation.online/health`. It must return `success: true` and `bucketBound: true`.

`config.js` is set to use `https://upload.flickverseanimation.online`. Do not switch it back to the `workers.dev` URL.

## Existing R2 binding

`wrangler.toml` binds the existing bucket `flickverseposter` as `POSTERS` and uses the existing public custom domain `https://images.flickverseanimation.online`. Do not create another bucket.

## Endpoints

- `GET /health` — reports Worker and bucket binding status.
- `POST /upload` — authenticated poster upload; returns a URL under `/posters/`.
- `POST /upload-subtitle` — authenticated SRT/VTT/ASS/SSA upload; returns a URL under `/subtitles/`.

All upload endpoints require the Admin Firebase ID token. Public reads are served by the configured R2 custom domain.
