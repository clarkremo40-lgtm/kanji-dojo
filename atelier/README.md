# Atelier — drawing & animation studio for Android

Procreate-style painting app (WebView + canvas engine) with an animation timeline and a drawing Academy.

* `src/` – app source (`src/js/*.js` are concatenated in order, `styles.css`, `index.html` template)
* `app.html` – bundled single-file app (what the APK and the in-app updater load)
* `version.json` – update manifest read by the app on launch
* `Atelier.apk` – installable APK
* `native/` – tiny Java shell (WebView, file save/open, update installer) + build scripts

## Release an update
```
node build.js --bump "What's new 1" "What's new 2"     # bumps build/version, writes app.html + version.json
native/fetch-tools.sh && TC=/tmp/atelier-tc native/build.sh   # only needed when native code changes (bump NATIVE_BUILD + minNative)
```
Push to `main`: installed apps see the new `version.json`, show the release notes and update themselves.
