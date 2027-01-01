package org.zahra.ai;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Locale;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity implements RecognitionListener {
    private static final int MIC_PERMISSION = 41;
    private static final String CHAT_URL = "https://zahra-ai-live.onrender.com/api/chat";
    private static final String MODEL_URL = "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip";
    private static final String MODEL_SHA256 = "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498";
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final ArrayList<JSONObject> history = new ArrayList<>();
    private LinearLayout root, messages;
    private ScrollView scroll;
    private TextView status;
    private EditText entry;
    private Button voiceButton, modelButton, sendButton, readingButton;
    private Model model;
    private Recognizer recognizer;
    private SpeechService speech;
    private TextToSpeech tts;
    private boolean voiceMode = false;
    private boolean modelLoading = false;
    private boolean requestInFlight = false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        buildUi();
        tts = new TextToSpeech(this, result -> {
            if (result == TextToSpeech.SUCCESS) {
                tts.setLanguage(Locale.UK);
                tts.setSpeechRate(0.94f);
            }
        });
        File modelDir = new File(getFilesDir(), "vosk-model-small-en-us-0.15");
        if (new File(modelDir, "am/final.mdl").exists()) loadModel(modelDir);
        else status.setText("Welcome. Download the offline voice pack to enable quiet, hands-free listening.");
    }

    private void buildUi() {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(22, 26, 22, 18);
        root.setBackgroundColor(Color.rgb(250, 247, 241));
        setContentView(root);

        TextView title = new TextView(this);
        title.setText("Zahra");
        title.setTextColor(Color.rgb(190, 76, 48));
        title.setTextSize(34);
        title.setGravity(Gravity.CENTER);
        root.addView(title, new LinearLayout.LayoutParams(-1, -2));

        status = new TextView(this);
        status.setText("Your friendly AI companion");
        status.setTextColor(Color.DKGRAY);
        status.setTextSize(14);
        status.setGravity(Gravity.CENTER);
        status.setPadding(0, 8, 0, 12);
        root.addView(status);

        modelButton = new Button(this);
        modelButton.setText("Download voice pack · about 40 MB");
        root.addView(modelButton);
        modelButton.setOnClickListener(v -> downloadModel());

        readingButton = new Button(this);
        readingButton.setText("Open Reading Room");
        root.addView(readingButton);
        readingButton.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://zahra-ai-home.onrender.com/reading.html"))));

        Button websiteButton = new Button(this);
        websiteButton.setText("Open full Zahra website");
        root.addView(websiteButton);
        websiteButton.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://zahra-ai-home.onrender.com/"))));

        Button privacyButton = new Button(this);
        privacyButton.setText("Privacy information");
        root.addView(privacyButton);
        privacyButton.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://zahra-ai-home.onrender.com/privacy.html"))));

        scroll = new ScrollView(this);
        LinearLayout.LayoutParams scrollParams = new LinearLayout.LayoutParams(-1, 0, 1);
        scrollParams.setMargins(0, 12, 0, 12);
        root.addView(scroll, scrollParams);
        messages = new LinearLayout(this);
        messages.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(messages);

        voiceButton = new Button(this);
        voiceButton.setText("Start hands-free conversation");
        root.addView(voiceButton);
        voiceButton.setOnClickListener(v -> toggleVoice());

        LinearLayout composer = new LinearLayout(this);
        composer.setOrientation(LinearLayout.HORIZONTAL);
        root.addView(composer);
        entry = new EditText(this);
        entry.setSingleLine(false);
        entry.setHint("Write to Zahra…");
        composer.addView(entry, new LinearLayout.LayoutParams(0, -2, 1));
        sendButton = new Button(this);
        sendButton.setText("Send");
        composer.addView(sendButton);
        sendButton.setOnClickListener(v -> sendMessage(entry.getText().toString().trim(), false));

        addMessage("Hello, I'm Zahra. I'm here whenever you need me.", false);
    }

    private void addMessage(String text, boolean user) {
        TextView bubble = new TextView(this);
        bubble.setText((user ? "You\n" : "Zahra\n") + text);
        bubble.setTextColor(Color.rgb(48, 43, 39));
        bubble.setTextSize(16);
        bubble.setPadding(16, 13, 16, 13);
        bubble.setBackgroundColor(user ? Color.rgb(245, 224, 210) : Color.WHITE);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
        p.setMargins(0, 5, 0, 5);
        messages.addView(bubble, p);
        scroll.post(() -> scroll.fullScroll(View.FOCUS_DOWN));
    }

    private void downloadModel() {
        if (modelLoading) return;
        modelLoading = true;
        modelButton.setEnabled(false);
        status.setText("Downloading the offline voice pack. Wi-Fi is recommended…");
        io.execute(() -> {
            File zip = new File(getCacheDir(), "vosk-model.zip");
            File target = new File(getFilesDir(), "vosk-model-small-en-us-0.15");
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(MODEL_URL).openConnection();
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                c.connect();
                if (c.getResponseCode() != 200) throw new Exception("Voice pack download failed.");
                try (BufferedInputStream in = new BufferedInputStream(c.getInputStream());
                     FileOutputStream out = new FileOutputStream(zip)) {
                    byte[] buffer = new byte[8192]; int n;
                    while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                } finally { c.disconnect(); }
                String actualHash = sha256(zip);
                if (!MODEL_SHA256.equals(actualHash)) throw new Exception("The downloaded voice pack failed its integrity check.");
                if (!target.exists() && !target.mkdirs()) throw new Exception("Could not prepare voice pack folder.");
                try (ZipInputStream zin = new ZipInputStream(new BufferedInputStream(new java.io.FileInputStream(zip)))) {
                    ZipEntry e;
                    while ((e = zin.getNextEntry()) != null) {
                        String name = e.getName();
                        String prefix = "vosk-model-small-en-us-0.15/";
                        if (!name.startsWith(prefix)) continue;
                        String relative = name.substring(prefix.length());
                        if (relative.isEmpty()) continue;
                        File outFile = new File(target, relative);
                        if (!outFile.getCanonicalPath().startsWith(target.getCanonicalPath() + File.separator))
                            throw new SecurityException("Invalid model archive path.");
                        if (e.isDirectory()) outFile.mkdirs();
                        else {
                            File parent = outFile.getParentFile();
                            if (parent != null) parent.mkdirs();
                            try (FileOutputStream out = new FileOutputStream(outFile)) {
                                byte[] buffer = new byte[8192]; int n;
                                while ((n = zin.read(buffer)) != -1) out.write(buffer, 0, n);
                            }
                        }
                        zin.closeEntry();
                    }
                }
                zip.delete();
                loadModel(target);
            } catch (Exception ex) {
                runOnUiThread(() -> {
                    modelLoading = false;
                    modelButton.setEnabled(true);
                    status.setText("Voice pack could not be downloaded. Check your connection and try again.");
                });
            }
        });
    }

    private String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (java.io.FileInputStream in = new java.io.FileInputStream(file)) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = in.read(buffer)) != -1) digest.update(buffer, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte value : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return hex.toString();
    }
    private void loadModel(File folder) {
        io.execute(() -> {
            try {
                Model loaded = new Model(folder.getAbsolutePath());
                runOnUiThread(() -> {
                    model = loaded;
                    modelLoading = false;
                    modelButton.setVisibility(View.GONE);
                    status.setText("Voice ready. Listening stays on one quiet microphone session.");
                });
            } catch (Exception e) {
                runOnUiThread(() -> {
                    modelLoading = false;
                    modelButton.setEnabled(true);
                    status.setText("The voice pack could not be opened. Please download it again.");
                });
            }
        });
    }

    private void toggleVoice() {
        if (voiceMode) { stopVoice(); return; }
        if (model == null) {
            status.setText("Please download the offline voice pack first.");
            return;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.RECORD_AUDIO}, MIC_PERMISSION);
            return;
        }
        startVoice();
    }

    private void startVoice() {
        try {
            recognizer = new Recognizer(model, 16000.0f);
            speech = new SpeechService(recognizer, 16000.0f);
            speech.startListening(this);
            voiceMode = true;
            voiceButton.setText("Stop conversation");
            status.setText("I'm listening. Speak naturally whenever you're ready.");
        } catch (Exception e) {
            status.setText("The microphone could not start. Please check microphone permission.");
            stopVoice();
        }
    }

    private void stopVoice() {
        voiceMode = false;
        if (speech != null) {
            speech.stop();
            speech.shutdown();
            speech = null;
        }
        if (recognizer != null) {
            recognizer.close();
            recognizer = null;
        }
        if (tts != null) tts.stop();
        voiceButton.setText("Start hands-free conversation");
        status.setText("Hands-free conversation is off.");
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == MIC_PERMISSION && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startVoice();
    }

    @Override public void onPartialResult(String hypothesis) { }

    @Override public void onResult(String hypothesis) {
        try {
            String text = new JSONObject(hypothesis).optString("text", "").trim();
            if (!text.isEmpty() && voiceMode) runOnUiThread(() -> sendMessage(text, true));
        } catch (Exception ignored) { }
    }

    @Override public void onFinalResult(String hypothesis) {
        onResult(hypothesis);
    }

    @Override public void onTimeout() { }

    @Override public void onError(Exception exception) {
        runOnUiThread(() -> status.setText("Microphone issue: " + exception.getMessage()));
    }

    private void sendMessage(String text, boolean fromVoice) {
        if (text == null || text.trim().isEmpty() || requestInFlight) return;
        requestInFlight = true;
        if (voiceMode && speech != null) speech.setPause(true);
        entry.setText("");
        addMessage(text, true);
        sendButton.setEnabled(false);
        status.setText("Zahra is thinking…");
        io.execute(() -> {
            HttpURLConnection connection = null;
            try {
                JSONArray msgs = new JSONArray();
                synchronized (history) {
                    for (JSONObject item : history) msgs.put(item);
                    JSONObject user = new JSONObject();
                    user.put("role", "user"); user.put("content", text);
                    msgs.put(user);
                }
                JSONObject body = new JSONObject();
                body.put("messages", msgs);
                connection = (HttpURLConnection) new URL(CHAT_URL).openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(45000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream out = connection.getOutputStream()) { out.write(body.toString().getBytes("UTF-8")); }
                int code = connection.getResponseCode();
                BufferedReader reader = new BufferedReader(new InputStreamReader(
                    code >= 200 && code < 300 ? connection.getInputStream() : connection.getErrorStream(), "UTF-8"));
                StringBuilder response = new StringBuilder(); String line;
                while ((line = reader.readLine()) != null) response.append(line);
                reader.close();
                JSONObject data = new JSONObject(response.toString());
                if (code < 200 || code >= 300) throw new Exception(data.optString("error", "Zahra could not reply."));
                String reply = data.optString("reply", "").trim();
                if (reply.isEmpty()) throw new Exception("Zahra returned an empty reply.");
                JSONObject userItem = new JSONObject(); userItem.put("role", "user"); userItem.put("content", text);
                JSONObject assistantItem = new JSONObject(); assistantItem.put("role", "assistant"); assistantItem.put("content", reply);
                synchronized (history) { history.add(userItem); history.add(assistantItem); while (history.size() > 20) history.remove(0); }
                runOnUiThread(() -> {
                    addMessage(reply, false);
                    sendButton.setEnabled(true);
                    requestInFlight = false;
                    status.setText(voiceMode ? "I'm listening. Carry on whenever you're ready." : "Ready when you are.");
                    if (voiceMode && tts != null) {
                        tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                            @Override public void onStart(String id) { }
                            @Override public void onDone(String id) { runOnUiThread(() -> { if (voiceMode && speech != null) speech.setPause(false); }); }
                            @Override public void onError(String id) { runOnUiThread(() -> { if (voiceMode && speech != null) speech.setPause(false); }); }
                        });
                        tts.speak(reply, TextToSpeech.QUEUE_FLUSH, null, "zahra-reply-" + System.currentTimeMillis());
                    } else if (voiceMode && speech != null) speech.setPause(false);
                });
            } catch (Exception e) {
                String message = e.getMessage() == null ? "Zahra could not connect." : e.getMessage();
                runOnUiThread(() -> {
                    addMessage(message, false);
                    sendButton.setEnabled(true);
                    requestInFlight = false;
                    status.setText("Please try again.");
                    if (voiceMode && speech != null) speech.setPause(false);
                });
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @Override protected void onDestroy() {
        stopVoice();
        if (tts != null) { tts.stop(); tts.shutdown(); }
        io.shutdownNow();
        super.onDestroy();
    }
}
