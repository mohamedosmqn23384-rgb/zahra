(() => {
  const tools = document.querySelector(".voice-tools");
  const input = document.querySelector("#chat-input");
  const form = document.querySelector("#chat-form");
  const messages = document.querySelector("#messages");
  const status = document.querySelector("#chat-status");
  if (!tools || !input || !form || !messages) return;
  const languages = [
    ["en-GB","English (UK)"],["so-SO","Somali"],["ar-SA","Arabic"],
    ["fr-FR","French"],["es-ES","Spanish"],["de-DE","German"],
    ["it-IT","Italian"],["pt-PT","Portuguese"],["sw-KE","Swahili"],
    ["tr-TR","Turkish"],["hi-IN","Hindi"],["ur-PK","Urdu"],
    ["zh-CN","Chinese"],["ja-JP","Japanese"],["ko-KR","Korean"]
  ];
  const language = document.createElement("select");
  language.setAttribute("aria-label","Choose the language to speak to Zahra");
  language.style.cssText = "max-width:100%;border:1px solid #ffffff2a;border-radius:999px;padding:8px 10px;color:#f4c8ad;background:#33322e;font-size:11px";
  for (const [code,label] of languages) {
    const option = document.createElement("option");
    option.value = code; option.textContent = label; language.append(option);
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
  auto.type = "checkbox"; auto.checked = true;
  autoLabel.append(auto, document.createTextNode("Speak replies"));
  tools.append(autoLabel);
  const stop = document.createElement("button");
  stop.type = "button"; stop.textContent = "Stop voice";
  stop.addEventListener("click", () => window.speechSynthesis?.cancel());
  tools.append(stop);
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let mic = document.querySelector("#voice-input");
  if (mic) { const fresh = mic.cloneNode(true); mic.replaceWith(fresh); mic = fresh; }
  if (mic && Recognition) {
    mic.textContent = "Speak to Zahra";
    mic.addEventListener("click", () => {
      const recognition = new Recognition();
      recognition.lang = language.value;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      mic.disabled = true; mic.textContent = "Listening…";
      recognition.onresult = event => { input.value = event.results[0][0].transcript; form.requestSubmit(); };
      recognition.onerror = () => { if (status) status.textContent = "I couldn't hear that. Please try again."; };
      recognition.onend = () => { mic.disabled = false; mic.textContent = "Speak to Zahra"; };
      try { recognition.start(); } catch { mic.disabled = false; mic.textContent = "Speak to Zahra"; }
    });
  } else if (mic) { mic.textContent = "Voice input unavailable"; mic.disabled = true; }
  function chooseVoice(lang) {
    const voices = window.speechSynthesis?.getVoices?.() || [];
    const base = lang.split("-")[0].toLowerCase();
    const matching = voices.filter(v => v.lang.toLowerCase().startsWith(base));
    // For English, prefer a gentle African-English regional voice when the device has one.
    // If none is installed, fall back to a natural UK English voice.
    const africanEnglish = base === "en"
      ? voices.filter(v => /^en-(ke|za|ng|gh|zw|ug|tz)(-|$)/i.test(v.lang || ""))
      : [];
    const femaleHint = /female|woman|samantha|victoria|zira|susan|karen|moira|tessa|serena|kate|libby/i;
    const preferredAfrican = africanEnglish.find(v => femaleHint.test(v.name))
      || africanEnglish.find(v => /natural|neural|enhanced/i.test(v.name))
      || africanEnglish[0];
    return preferredAfrican
      || matching.find(v => femaleHint.test(v.name))
      || matching.find(v => /natural|neural|enhanced/i.test(v.name))
      || matching[0]
      || voices.find(v => /^en-GB/i.test(v.lang || ""))
      || voices.find(v => /^en/i.test(v.lang || ""))
      || null;
  }
  function speak(text, lang) {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang || language.value; utterance.rate = 0.90; utterance.pitch = 1.05;
    const voice = chooseVoice(utterance.lang); if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }
  let read = document.querySelector("#voice-output");
  if (read) { const fresh = read.cloneNode(true); read.replaceWith(fresh); read = fresh;
    read.textContent = "Read last reply";
    read.addEventListener("click", () => {
      const replies = [...messages.querySelectorAll(".message:not(.user)")];
      const last = replies.reverse().find(el => !el.textContent.trim().startsWith("Thinking"));
      if (last) speak(last.textContent.replace("Zahra","").trim(), language.value);
    });
  }
  const observer = new MutationObserver(records => {
    if (!auto.checked) return;
    const added = records.flatMap(record => [...record.addedNodes]).filter(node => node.nodeType === 1);
    const reply = added.reverse().find(el => el.classList.contains("message") && !el.classList.contains("user") && !el.classList.contains("error") && !el.textContent.trim().startsWith("Thinking"));
    if (reply) speak(reply.textContent.replace("Zahra","").trim(), language.value);
  });
  observer.observe(messages,{childList:true});
  window.speechSynthesis?.getVoices?.();
  if (status) status.textContent = "Voice ready · choose a language";
})();