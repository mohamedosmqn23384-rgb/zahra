# Zahra Android app (quiet voice prototype)

This is a separate native Android app. It does not replace or modify the live website.

- Offline microphone recognition uses Vosk on Android's AudioRecord stream, not Android SpeechRecognizer.
- The microphone session remains open while Zahra speaks; recognition is paused and resumed without repeatedly restarting the system recognizer.
- Replies use the phone's built-in English (UK) text-to-speech voice.
- Chat replies use the existing Zahra API at https://zahra-ai-live.onrender.com/api/chat.
- First launch requires a one-time download of the Vosk English voice pack (about 40 MB). Wi-Fi is recommended. The pack is stored privately on the phone.
- The current offline speech model is US English; accent and word accuracy must be tested on the target Samsung phone.

## Build

Use Gradle 8.13 and Android Gradle Plugin 8.13.0:

`gradle assembleDebug`

The debug APK is created at `app/build/outputs/apk/debug/app-debug.apk`.

## Google Play release signing

The CI workflow can create a signed release AAB only when all four GitHub Actions repository secrets are configured:

- `ANDROID_KEYSTORE_BASE64`: the upload keystore file encoded as one base64 string.
- `ANDROID_STORE_PASSWORD`: the keystore password.
- `ANDROID_KEY_ALIAS`: the upload key alias.
- `ANDROID_KEY_PASSWORD`: the upload key password.

Create and retain the upload keystore securely. Keep an offline backup. Never commit the keystore, passwords, or base64 keystore content to GitHub, and never send them in chat. Add the four values under GitHub repository Settings → Secrets and variables → Actions. The workflow then produces `zahra-android-signed-aab`; without them it deliberately produces an unsigned bundle only.

The upload key is important: losing it can complicate future Play Store updates. Google Play App Signing should be enabled when creating the Play listing. Do not publish the app until the signed bundle and store listing have been checked.
