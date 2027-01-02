(() => {
  const tools = document.querySelector(".tools");
  const input = document.querySelector("#chat-input");
  const form = document.querySelector("#chat-form");
  const messages = document.querySelector("#messages");
  const status = document.querySelector("#chat-status");
  if (!tools || !input || !form || !messages) return;

  // Browser voices vary by device. Offer a broad set and use the closest
  // installed voice; never claim a voice exists when the device lacks one.
  const languages = [
    ["en-GB","English (UK)"],["en-US","English (US)"],["en-KE","English (Kenya)"],
    ["en-ZA","English (South Africa)"],["en-NG","English (Nigeria)"],["so-SO","Somali"],
    ["ar-SA","Arabic"],["am-ET","Amharic"],["om-ET","Oromo"],["sw-KE","Swahili"],
    ["fr-FR","French"],["es-ES","Spanish"],["pt-PT","Portuguese"],["de-DE","German"],
    ["it-IT","Italian"],["nl-NL","Dutch"],["sv-SE","Swedish"],["no-NO","Norwegian"],
    ["da-DK","Danish"],["fi-FI","Finnish"],["pl-PL","Polish"],["cs-CZ","Czech"],
    ["sk-SK","Slovak"],["uk-UA","Ukrainian"],["ru-RU","Russian"],["el-GR","Greek"],
    ["tr-TR","Turkish"],["he-IL","Hebrew"],["fa-IR","Persian"],["ur-PK","Urdu"],
    ["hi-IN","Hindi"],["bn-BD","Bengali"],["pa-IN","Punjabi"],["gu-IN","Gujarati"],
    ["ta-IN","Tamil"],["te-IN","Telugu"],["ml-IN","Malayalam"],["mr-IN","Marathi"],
    ["ne-NP","Nepali"],["zh-CN","Chinese (Mandarin)"],["zh-TW","Chinese (Taiwan)"],
    ["ja-JP","Japanese"],["ko-KR","Korean"],["th-TH","Thai"],["vi-VN","Vietnamese"],
    ["id-ID","Indonesian"],["ms-MY","Malay"],["tl-PH","Filipino"],["yo-NG","Yoruba"],
    ["ha-NG","Hausa"],["zu-ZA","Zulu"],["xh-ZA","Xhosa"],["rw-RW","Kinyarwanda"]
  ];

  const language = document.createElement("select");
  language.setAttribute("aria-label", "Choose the language for voice input and replies");
  language.style.cssText = "max-width:100%;border:1px solid #ffffff2a;border-radius:999px;padding:8px 10px;color:#f4c8ad;background:#33322e;font-size:11px";
  for (const [code, label] of languages) {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = label;
    language.append(option);
  }
  try { language.value = localStorage.getItem("zahra-voice-language") || "en-GB"; } catch {}
  if (!languages.some(([code]) => code === language.value)) language.value = "en-GB";
  language.addEventListener("change", () => {
    try { localStorage.setItem("zahra-voice-language", language.value); } catch {}
    if (status) status.textContent = "Voice language: " + language.options[language.selectedIndex].text;
  });
  tools.prepend(language);

  const autoLabel = document.createElement("label");
  autoLabel.style.cssText = "display:inline-flex;align-items:center;gap:6px;color:#f4c8ad;font-size:11px;padding:7px 4px";
  const auto = document.createElement("input");
  auto.type = "checkbox";
  auto.checked = true;
  autoLabel.append(auto, document.createTextNode("Speak replies"));
  tools.append(autoLabel);
  document.querySelector("#stop-talking")?.addEventListener("click", () => {
    auto.checked = false;
    endVoiceSession(false);
  });

  const stop = document.createElement("button");
  stop.type = "button";
  stop.textContent = "Stop talking";
  stop.addEventListener("click", () => { auto.checked = false; endVoiceSession(); });
  tools.append(stop);

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let mic = document.querySelector("#voice-input");
  if (mic) {
    const fresh = mic.cloneNode(true);
    mic.replaceWith(fresh);
    mic = fresh;
  }
  // Make the microphone the main voice-conversation control.
  const voiceStyle = document.createElement("style");
  voiceStyle.textContent = `
    .tools #voice-input {
      display:inline-flex;align-items:center;justify-content:center;gap:10px;
      min-height:48px;padding:0 20px;border:0;border-radius:999px;
      background:#e96843;color:#fff;font-size:14px;font-weight:700;
      box-shadow:0 5px 18px #e9684340;cursor:pointer;
      transition:transform .15s ease,background .15s ease,box-shadow .15s ease;
    }
    .tools #voice-input::before { content:"🎙";font-size:18px; }
    .tools #voice-input:hover { background:#d85d3b;transform:translateY(-1px); }
    .tools #voice-input.is-listening {
      background:#a9342e;box-shadow:0 0 0 4px #e9684340;
    }
    .tools #voice-input.is-listening::before { content:"●";font-size:13px; }
    .tools #voice-input:disabled { opacity:.65;cursor:not-allowed; }
    @media(prefers-reduced-motion:reduce) { .tools #voice-input { transition:none; } }
  `;
  document.head.append(voiceStyle);

  let voiceSessionActive = false;
  let recognition = null;
  let listening = false;
  let waitingForReply = false;
  let finalTranscript = "";
  let silenceTimer = null;
  let restartTimer = null;
  let restartAfterReplyTimer = null;

  function showVoiceState() {
    if (!mic) return;
    mic.classList.toggle("is-listening", voiceSessionActive);
    mic.setAttribute("aria-pressed", String(voiceSessionActive));
    mic.textContent = voiceSessionActive ? "Stop hands-free" : "Start hands-free";
    mic.setAttribute("aria-label", voiceSessionActive
      ? "Stop hands-free voice conversation"
      : "Start hands-free voice conversation with Zahra");
  }

  function startRecognition() {
    if (!voiceSessionActive || waitingForReply || listening || !Recognition) return;
    clearTimeout(restartTimer);
    recognition = new Recognition();
    recognition.lang = language.value;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    listening = true;
    if (status) status.textContent = "Zahra is listening. Just speak naturally.";
    recognition.onresult = event => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript?.trim();
        if (!transcript) continue;
        if (event.results[i].isFinal) finalTranscript += (finalTranscript ? " " : "") + transcript;
        else interim += transcript;
      }
      if (finalTranscript || interim) {
        if (status) status.textContent = interim
          ? "I can hear you…"
          : "Got that. I'm waiting for you to finish.";
        clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          if (!voiceSessionActive || !finalTranscript.trim()) return;
          waitingForReply = true;
          try { recognition?.stop(); } catch {}
        }, 1250);
      }
    };
    recognition.onerror = event => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        if (status) status.textContent = "Microphone permission is blocked. Allow it in your browser settings, then start hands-free again.";
        endVoiceSession(false);
      } else if (event.error !== "no-speech" && status) {
        status.textContent = "Voice connection interrupted. Trying to reconnect…";
      }
    };
    recognition.onend = () => {
      listening = false;
      recognition = null;
      if (!voiceSessionActive) return;
      if (waitingForReply && finalTranscript.trim()) {
        const message = finalTranscript.trim();
        finalTranscript = "";
        clearTimeout(silenceTimer);
        if (status) status.textContent = "Sending your words to Zahra…";
        // Use one listening turn at a time. Android speech recognition can
        // play audible start/stop tones when it is restarted automatically.
        // Stop listening after the visitor speaks; they can tap again after
        // Zahra replies. Spoken replies remain enabled.
        voiceSessionActive = false;
        waitingForReply = false;
        showVoiceState();
        input.value = message;
        form.requestSubmit();
        return;
      }
      if (!waitingForReply) {
        // Do not rapidly restart Android/browser speech recognition after a
        // no-speech end: repeated start/stop cycles can produce repeated beeps.
        // Pause cleanly and let the visitor restart hands-free deliberately.
        auto.checked = false;
        endVoiceSession(false);
        if (status) status.textContent = "Microphone paused by your browser. Tap Start hands-free to listen again.";
      }
    };
    try {
      recognition.start();
    } catch {
      // Some mobile browsers reject a microphone start. Repeated automatic
      // retries can trigger repeated system tones, so stop and ask for a tap.
      listening = false;
      recognition = null;
      voiceSessionActive = false;
      waitingForReply = false;
      clearTimeout(restartTimer);
      showVoiceState();
      if (status) status.textContent = "The microphone could not start. Tap Start hands-free to try again.";
    }
  }

  function endVoiceSession(updateStatus = true) {
    voiceSessionActive = false;
    waitingForReply = false;
    clearTimeout(silenceTimer);
    clearTimeout(restartTimer);
    clearTimeout(restartAfterReplyTimer);
    try { recognition?.abort(); } catch {}
    recognition = null;
    listening = false;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    showVoiceState();
    if (updateStatus && status) status.textContent = "Hands-free voice is off.";
  }

  if (mic && Recognition) {
    showVoiceState();
    mic.addEventListener("click", () => {
      if (voiceSessionActive) {
        endVoiceSession();
        return;
      }
      window.speechSynthesis?.cancel();
      voiceSessionActive = true;
      waitingForReply = false;
      finalTranscript = "";
      showVoiceState();
      if (status) status.textContent = "Starting microphone…";
      startRecognition();
    });
  } else if (mic) {
    mic.textContent = "Voice not supported here";
    mic.disabled = true;
    mic.title = "Try opening Zahra in Chrome on Android or a supported browser.";
  }


  function chooseVoice(lang) {
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const base = lang.split("-")[0].toLowerCase();
    const matching = voices.filter(voice => voice.lang.toLowerCase().startsWith(base));
    if (base === "en") {
      const british = voices.filter(voice => /^en-GB(-|$)/i.test(voice.lang || ""));
      const african = voices.filter(voice => /^en-(ke|za|ng|gh|zw|ug|tz)(-|$)/i.test(voice.lang || ""));
      const natural = /natural|neural|enhanced|online/i;
      const gentle = /female|woman|samantha|victoria|zira|susan|karen|moira|tessa|serena|kate|libby|hannah|sonia/i;
      // Prefer a natural-sounding British voice, then a natural African-English
      // voice if the device has one. Fall back gracefully to installed voices.
      const preferred = british.find(voice => natural.test(voice.name) && gentle.test(voice.name))
        || british.find(voice => natural.test(voice.name))
        || african.find(voice => natural.test(voice.name) && gentle.test(voice.name))
        || african.find(voice => natural.test(voice.name))
        || british.find(voice => gentle.test(voice.name))
        || african.find(voice => gentle.test(voice.name))
        || british[0]
        || african[0];
      if (preferred) return preferred;
    }
    const natural = /natural|neural|enhanced/i;
    return matching.find(voice => natural.test(voice.name))
      || matching[0]
      || voices.find(voice => /^en-GB/i.test(voice.lang || ""))
      || null;
  }

  // Clean formatting before speech, without changing the written reply.
  function cleanSpeechText(value) {
    return String(value || "")
      .replace(/```[\s\S]*?```/g, " Code block omitted. ")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)]*\)/g, "$1")
      .replace(/<https?:\/\/[^>]+>/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/^\s{0,3}#{1,6}\s*/gm, "")
      .replace(/^\s*>\s?/gm, "")
      .replace(/^\s*(?:[-+*]\s+|\d+[.)]\s+)/gm, "")
      .replace(/\*{1,3}([^*\n]+)\*{1,3}/g, "$1")
      .replace(/_{1,3}([^_\n]+)_{1,3}/g, "$1")
      .replace(/~~([^~]+)~~/g, "$1")
      .replace(/`([^`]*)`/g, "$1")
      .replace(/^\s*[-*_]{3,}\s*$/gm, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, " and ")
      .replace(/&lt;/gi, " less than ")
      .replace(/&gt;/gi, " greater than ")
      .replace(/&quot;|&#39;|&apos;/gi, "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\.{2,}/g, ", ")
      .replace(/[\*_#`|~^]+/g, " ")
      .replace(/\s+([,.;!?])/g, "$1")
      .replace(/([,;:])(?:\s*[,;:])+/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function detectReplyLanguage(text) {
    const sample = String(text || "");
    const has = pattern => pattern.test(sample);
    if (has(/[ぁ-ゟ゠-ヿ]/u)) return "ja-JP";
    if (has(/[\u4e00-\u9fff]/u)) return "zh-CN";
    if (has(/[\uac00-\ud7af]/u)) return "ko-KR";
    if (has(/[\u0e00-\u0e7f]/u)) return "th-TH";
    if (has(/[\u0590-\u05ff]/u)) return "he-IL";
    if (has(/[\u0600-\u06ff\u0750-\u077f]/u)) return "ar-SA";
    if (has(/[\u0900-\u097f]/u)) return "hi-IN";
    if (has(/[\u0980-\u09ff]/u)) return "bn-BD";
    if (has(/[\u0b80-\u0bff]/u)) return "ta-IN";
    if (has(/[\u0c00-\u0c7f]/u)) return "te-IN";
    if (has(/[\u0370-\u03ff]/u)) return "el-GR";
    if (has(/[\u0400-\u04ff]/u)) return /[іїєґ]/i.test(sample) ? "uk-UA" : "ru-RU";
    const words = sample.toLowerCase().match(/[a-zà-ÿ]+/g) || [];
    const dictionaries = [
      ["es-ES", ["hola","gracias","porque","para","pero","tambien","cómo","estoy","puedo","quiero","usted","buenos"]],
      ["fr-FR", ["bonjour","merci","avec","pour","mais","vous","nous","je","suis","une","pas"]],
      ["de-DE", ["hallo","danke","und","nicht","ich","bin","ist","mit","für","eine","das","der"]],
      ["it-IT", ["ciao","grazie","perché","sono","che","non","una","con","questo","buongiorno"]],
      ["pt-PT", ["olá","obrigado","obrigada","você","não","uma","para","com","estou","porque"]],
      ["nl-NL", ["hallo","bedankt","niet","een","het","de","voor","met","zijn","goedemorgen"]],
      ["tr-TR", ["merhaba","teşekkür","için","değil","bir","ben","sen","nasıl","evet","hayır"]],
      ["so-SO", ["iska","mahadsanid","waan","ahay","iyo","laakiin","waxaan","adiga","sidee","walaal"]],
      ["sw-KE", ["habari","asante","tafadhali","ndiyo","hapana","karibu","kwa","sana","nina","una"]],
      ["pl-PL", ["cześć","dziękuję","jest","nie","tak","proszę","bardzo","dobrze","jak","możesz"]]
    ];
    let best = null, score = 0;
    for (const [code, markers] of dictionaries) {
      const count = markers.reduce((total, word) => total + (words.includes(word) ? 1 : 0), 0);
      if (count > score) { best = code; score = count; }
    }
    return score >= 2 ? best : language.value;
  }

  // Animate Zahra's Z emblem while the spoken reply is playing.
  const speakingStyle = document.createElement("style");
  speakingStyle.textContent = `
    .mark, .sun span { transform-origin:center; }
    body.zahra-speaking .mark {
      animation: zahra-z-voice 650ms ease-in-out infinite alternate;
      box-shadow: 0 0 0 5px #e9684322, 0 0 24px #e9684380;
    }
    body.zahra-speaking .sun {
      animation: zahra-sun-voice 900ms ease-in-out infinite alternate;
      box-shadow: 0 30px 70px #bd684044, 0 0 35px #e9684360;
    }
    body.zahra-speaking .sun span {
      animation: zahra-z-voice 520ms ease-in-out infinite alternate;
      text-shadow: 0 0 18px #fff;
    }
    @keyframes zahra-z-voice {
      from { transform: scale(1) rotate(-2deg); }
      to { transform: scale(1.10) rotate(2deg); }
    }
    @keyframes zahra-sun-voice {
      from { transform: scale(1); filter:brightness(1); }
      to { transform: scale(1.045); filter:brightness(1.12); }
    }
    @media(prefers-reduced-motion:reduce) {
      body.zahra-speaking .mark, body.zahra-speaking .sun,
      body.zahra-speaking .sun span { animation:none; }
    }
  `;
  document.head.append(speakingStyle);
  const setSpeaking = active => document.body.classList.toggle("zahra-speaking", Boolean(active));

  function speak(text, lang) {
    const cleanText = cleanSpeechText(text);
    if (!("speechSynthesis" in window) || !cleanText) return;
    setSpeaking(false);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = detectReplyLanguage(cleanText) || lang || language.value;
    // A slightly slower pace and softer pitch give installed voices a
    // calmer delivery. The actual timbre still depends on the visitor's device.
    utterance.rate = 0.91;
    utterance.pitch = 1.04;
    utterance.volume = 0.94;
    const voice = chooseVoice(utterance.lang);
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      if (voiceSessionActive) {
        waitingForReply = false;
        clearTimeout(restartAfterReplyTimer);
        finalTranscript = "";
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRecognition, 450);
      }
    };
    utterance.onerror = () => {
      setSpeaking(false);
      if (voiceSessionActive) {
        waitingForReply = false;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRecognition, 600);
      }
    };
    window.speechSynthesis.speak(utterance);
  }

  let read = document.querySelector("#voice-output");
  if (read) {
    const fresh = read.cloneNode(true);
    read.replaceWith(fresh);
    read = fresh;
    read.textContent = "Read reply aloud";
    read.addEventListener("click", () => {
      const replies = [...messages.querySelectorAll(".msg:not(.user):not(.error)")];
      const last = replies.reverse().find(element => !element.textContent.trim().startsWith("Thinking"));
      if (last) speak(last.textContent.replace(/^Zahra/i, "").trim(), language.value);
    });
  }

  const observer = new MutationObserver(records => {
    const added = records.flatMap(record => [...record.addedNodes]).filter(node => node.nodeType === 1);
    const reply = added.reverse().find(element =>
      element.classList.contains("msg")
      && !element.classList.contains("user")
      && !element.classList.contains("error")
      && !element.textContent.trim().startsWith("Thinking")
    );
    if (!reply) return;
    if (auto.checked && "speechSynthesis" in window) {
      speak(reply.textContent.replace(/^Zahra/i, "").trim(), language.value);
    } else if (voiceSessionActive) {
      waitingForReply = false;
      clearTimeout(restartAfterReplyTimer);
      restartTimer = setTimeout(startRecognition, 450);
    }
  });
  observer.observe(messages, { childList: true });
  window.speechSynthesis?.getVoices?.();
  if (status) status.textContent = "Voice ready · choose a language";
})();