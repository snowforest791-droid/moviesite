# Flickverse R2 Upload Worker

This Worker uploads admin poster files to the existing Cloudflare R2 bucket `flickverseposter`. It does not replace Firebase or Firestore.

## Security model

- The browser sends the signed-in Firebase user's ID token.
- The Worker verifies the RS256 signature and Firebase claims.
- The token UID (`sub`) must match the `ADMIN_UID` Worker secret.
- No R2 access key, secret key, or shared upload password is placed in the website.
- Only valid JPEG, PNG, WebP, and AVIF image files up to 10 MB are accepted. SVG is intentionally blocked.

## Deploy (Windows PowerShell)

1. Install Node.js LTS if it is not already installed.
2. Open PowerShell and change into this `worker` folder.
3. Run:

   ```powershell
   npm install
   npx wrangler login
   npx wrangler secret put ADMIN_UID
   ```

4. When prompted for `ADMIN_UID`, paste this verified Admin UID when prompted: `STipe4fGtdOeRv4aRPwp6C6DKKy1`. Do not use the admin email. Keep it out of frontend JavaScript and source-control secrets.
5. Deploy:

   ```powershell
   npx wrangler deploy
   ```

6. Copy the Worker URL shown after deploy. It will look like `https://flickverse-r2-upload.<your-subdomain>.workers.dev`.
7. In the website's `config.js`, set `self.R2_UPLOAD_ENDPOINT` to that exact Worker URL (without a trailing slash), then deploy the website.
8. Open `https://<worker-url>/health`. It should return JSON with `success: true` and `bucketBound: true`.

## R2 binding

`wrangler.toml` already binds the existing bucket `flickverseposter` as `POSTERS`. Do not create a second bucket. Confirm the Cloudflare account selected by `wrangler login` is the account that owns the bucket.

## Firebase Admin UID and Firestore rules

The Worker requires the same real Admin UID that is allowed by Firestore rules. The repository's current `firestore.rules` contains the placeholder `YOUR_ADMIN_UID`; replace it with the actual admin UID before publishing these rules. Do not publish rules containing the placeholder. Keep public movie reads restricted to published content.

## Website behavior

In Admin → Movie & Series Editor, choose a poster image and click `Upload Poster to R2`. The URL is filled into `R2 Poster Fallback URL`. Then click the normal Save button. Firestore stores that URL in `posterFallbackUrl`, while the original TMDB `posterPath` remains unchanged. Public poster images try the TMDB path first and switch to the R2 URL if the TMDB image fails.
