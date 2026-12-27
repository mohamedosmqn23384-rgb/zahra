# Zahra Android app (Trusted Web Activity)

This is a separate Android packaging workstream. The live website and main branch remain unchanged.

## Confirmed app identity

- Application ID: `com.mohamedabdi.osman.zahra`
- Display name: `Zahra`
- Website: `https://zahra-ai-home.onrender.com/`
- Web manifest: `https://zahra-ai-home.onrender.com/manifest.webmanifest`
- Android wrapper: Google ChromeLabs Bubblewrap / Trusted Web Activity

## Generate the Android project

Run from this repository in a Node.js 18+ environment with Java/Android build tools available:

```bash
npx @bubblewrap/cli init --manifest=https://zahra-ai-home.onrender.com/manifest.webmanifest --directory=android
```

During setup, confirm the application ID above and use the app name Zahra. Keep the generated signing keystore outside Git; never commit it or its passwords.

Then validate and build:

```bash
npx @bubblewrap/cli validate --url=https://zahra-ai-home.onrender.com/
npx @bubblewrap/cli build --manifest=android/twa-manifest.json
```

Bubblewrap's initialization creates `android/twa-manifest.json`, the Android Gradle project, and signing-key material. The signing-key generation is intentionally left to the owner-controlled build environment so the private key and passwords never enter this repository.

## Required before Play Store release

1. Create and safely back up the owner-held signing key.
2. Obtain its SHA-256 certificate fingerprint.
3. Publish `/.well-known/assetlinks.json` on the website using that fingerprint and the application ID.
4. Verify Digital Asset Links and test the signed app on an Android device.
5. Build a signed Android App Bundle (AAB), then complete the Play Console listing and review.

Do not upload a keystore, passwords, API keys, or service-account JSON to GitHub.
