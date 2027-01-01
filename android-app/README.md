# Zahra Android app (quiet voice prototype)

This is a separate native Android app. It does not replace or modify the live website.

- Offline microphone recognition uses Vosk on Android's AudioRecord stream, not Android SpeechRecognizer.
- The microphone session remains open while Zahra speaks; recognition is paused and resumed without repeatedly restarting the system recognizer.
- Replies use the phone's built-in English (UK) text-to-speech voice.
- Chat replies use the existing Zahra API at https://zahra-ai-live.onrender.com/api/chat.
- First launch requires a one-time download of the Vosk English voice pack (about 40 MB). Wi-Fi is recommended. The pack is stored privately on the phone.
- The current offline speech model is US English; accent and word accuracy must be tested on the target Samsung phone.

Build with Gradle 8.13 and Android Gradle Plugin 8.13.0:
`gradle assembleDebug`

The debug APK is created at `app/build/outputs/apk/debug/app-debug.apk`.
