# Flickverse Android App

This repository now includes a Capacitor Android wrapper, an installable PWA, offline Firestore metadata caching, poster downloads for offline viewing, and a GitHub Actions APK build.

## What works offline
- Posters that were downloaded in **Offline** are kept in the app's private browser cache and continue to display when the network is unavailable.
- Firestore persists movie/series documents and query results that the user has already loaded. The catalog can reopen from cached data when offline.
- The app shell, styles, app scripts and Firebase SDK modules are cached after the first successful online visit.
- Video streams and third-party embedded players still need an internet connection. This release does not download video files.

## Android APK from GitHub
1. Push the project files to the existing GitHub repository's `main` or `master` branch.
2. Open **Actions** → **Build Flickverse Android APK**.
3. Select **Run workflow** if it did not start automatically.
4. When the run finishes, open its Artifacts section and download `flickverse-android-debug`.
5. Extract the ZIP and install `app-debug.apk` on the Android phone. For a private test APK, allow installation from that source when Android asks.

The workflow generates the Capacitor Android project on GitHub's build runner and creates a debug APK. A Play Store release needs a separately signed release key and Play Console setup; do not upload the debug APK to Google Play.

## Local Android build (optional)
Requirements: Node.js 20+, Android Studio, Android SDK, and Java 21.

```bash
npm install
npm run android:add
npx cap open android
```

## Poster offline downloads
Open Flickverse on the phone while online, tap **Offline** in the bottom navigation, then choose **Save this mode's posters**. The app saves up to 150 uncached posters per batch; tap again to save the next batch. A single title's poster can also be saved from its detail page.

Poster data is stored inside Flickverse's app cache. It does not request broad storage access. On Android 10+, app-owned files/media can be managed without a broad storage permission. If a future feature exports posters to a public Gallery/Downloads folder, it should use Android's MediaStore or system file picker instead of requesting all-files access.

## Important
- Keep `config.js` and the existing Firebase project settings unchanged.
- Keep the existing Firestore rules and Admin UID unchanged.
- Android offline availability starts after the app has been opened online and content/posters have been loaded or explicitly saved.
