# Flickverse — KeepFast Integration

Static Firebase + Firestore + GitHub Pages streaming catalog.

## Included KeepFast features
- Movie / TV embed URLs generated from TMDB IDs.
- Global Player Options stored in `settings/player` and applied to KeepFast iframe URLs: `autoplay`, `title`, `poster`, `autonext`, `nextbutton`, `color`, optional `sub`.
- KeepFast `postMessage` listener for `MEDIA_DATA` and `KF_EVENT` messages from `https://keepfast.st`.
- Continue Watching saved in browser `localStorage` under `mz_progress` and rendered from the catalog. Movie progress can resume using `?t=`; TV progress resumes at the recorded season / episode.
- Admin > KeepFast API fetches `/api/latest/movies?page=N` and `/api/latest/tv?page=N`. Each imported item is saved as a Draft and must be reviewed/published in Content Library.

## Deployment
1. Upload the contents of this folder to the existing GitHub repository and commit.
2. Keep the existing `config.js` Firebase configuration and `CNAME` unchanged.
3. In Firebase Authentication, ensure the existing admin email/password account remains enabled.
4. Keep the existing Firestore Admin UID rule unchanged; do not publish rules with a placeholder or replace it with an email address.
5. Admin > Settings > KeepFast Player Defaults can be used to configure the default player options.
6. Admin > KeepFast API can import latest titles as drafts. Review them in Content Library before publishing.

## Notes / limitations
- Continue Watching currently follows KeepFast's documented browser-storage pattern and is saved per browser/device. Cross-device sync requires a public user sign-in/account system and per-user Firestore rules, which this source project does not currently include.
- KeepFast iframe playback controls remain inside the provider iframe. The site listens for the documented message events; browser cross-origin restrictions prevent arbitrary control of an iframe unless the provider accepts the corresponding command format.
- The Latest API calls are made directly from the browser. If the provider blocks cross-origin (CORS) requests, a same-origin server-side proxy will be needed.
- KeepFast's live API was not reachable from the build environment, so response parsing is defensive and should be confirmed against a live API response after deployment.


## Cloudflare R2 poster uploads

The `worker/` folder contains an authenticated Cloudflare Worker for uploading poster fallback images and subtitle files to the existing `flickverseposter` R2 bucket. Follow `worker/README.md` to attach the custom domain `upload.flickverseanimation.online`. `config.js` is configured to use that endpoint. The Worker requires the existing Firebase Admin UID as the `ADMIN_UID` secret. No R2 credentials belong in frontend code.

## Admin subtitle uploads

Admin can upload SRT, VTT, ASS, or SSA subtitle files to the existing R2 bucket. The returned URL is saved in the movie or episode subtitle URL field when the content is saved. VTT subtitles can be selected by the native player for direct MP4/WebM/OGG sources; embedded players remain controlled by their provider.

## Data safety

Movie and settings saves use Firestore merge writes so fields added by other parts of the existing site are not discarded when an Admin edits a title or settings document.

## GitHub notification setup

The included `.github/workflows/notify.yml` runs every 15 minutes or manually. Configure repository secret `FIREBASE_SERVICE_ACCOUNT` with the Firebase service-account JSON and repository variable `SITE_URL` with `https://flickverseanimation.online/`. The Admin notification form only queues messages; the workflow sends them.


## UI improvements
- Admin console now uses English labels, a refreshed animated dashboard style, and responsive layouts.
- The public catalog includes an English / Burmese language switch. The selected language is saved locally per browser.
- Admin saves and KeepFast latest imports check TMDB / AniList IDs and normalized Title + Year + Type before creating a second entry. Duplicate saves open the existing title for editing instead.


## Two website experiences
The public catalog now has two separate visual modes: Cinema (live-action movies and series) and Animation (anime, animation, cartoons, kids and family titles). Admins keep using the regular content editor; `contentMode` is inferred automatically from AniList source and genre names / TMDB genre IDs. Older Firestore records are also classified at render time. The selected public mode is remembered in the browser.

## Android app and offline mode
See [ANDROID-APP-README.md](ANDROID-APP-README.md) for the Capacitor Android wrapper, installable PWA setup, offline Firestore cache, poster downloads, and GitHub Actions APK workflow.
