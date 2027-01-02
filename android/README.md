# Zahra Android app (Trusted Web Activity)

This is a separate Android packaging workstream. The live website and main branch remain unchanged.

## Confirmed app identity

- Application ID: `com.mohamedabdi.osman.zahra`
- Display name: `Zahra`
- Website: `https://zahra-ai-home.onrender.com/`
- Web manifest: `https://zahra-ai-home.onrender.com/manifest.webmanifest`
- Android wrapper: Google ChromeLabs Bubblewrap / Trusted Web Activity

## Prepare the build environment

Use Node.js 18 or newer. Bubblewrap can offer to install the required Java JDK and Android SDK tools on first run. Do not use `sudo npm`.

```bash
npm install -g @bubblewrap/cli
bubblewrap doctor
```

## Generate the Android project

Run from the repository root:

```bash
bubblewrap init --manifest="https://zahra-ai-home.onrender.com/manifest.webmanifest" --directory="android"
```

In the setup wizard, confirm:
- Application ID: `com.mohamedabdi.osman.zahra`
- App name: `Zahra`
- Website origin: `https://zahra-ai-home.onrender.com`

Bubblewrap creates `android/twa-manifest.json`, the Android Gradle project, and a signing keystore. The keystore is private release material: keep it outside Git, never upload it to GitHub, and make a secure owner-held backup before the Codespace is removed. Do not put passwords or private keys in chat.

## Validate and build

```bash
bubblewrap validate --url="https://zahra-ai-home.onrender.com/"
bubblewrap build --manifest="android/twa-manifest.json"
```

Bubblewrap's build generates Android release artifacts. Keep the signed AAB and keystore private until the owner is ready to submit through their own Play Console account.

## Required before Play Store release

1. Confirm the live PWA passes Bubblewrap validation.
2. Safely back up the owner-held signing keystore and its passwords.
3. Obtain the signing certificate SHA-256 fingerprint.
4. Publish `/.well-known/assetlinks.json` on the website with the exact package ID and fingerprint.
5. Verify Digital Asset Links and test the signed app on an Android device.
6. Complete the Play Console listing, policy declarations, and review using the owner's account.

Do not upload a keystore, passwords, API keys, or service-account JSON to GitHub.
