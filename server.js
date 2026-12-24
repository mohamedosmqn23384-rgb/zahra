require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const port = Number(process.env.PORT || 4173);
const apiKey = process.env.OPENAI_API_KEY;
const apiBase = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
const ollamaUrl = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const ollamaModel = process.env.OLLAMA_MODEL || "qwen2.5:3b";

app.use(express.json({ limit: "100kb" }));
app.use(express.static(__dirname));

const systemPrompt =
  "You are Zahra, a warm, thoughtful, concise AI companion. Listen carefully, " +
  "answer questions accurately, give practical and kind advice, and ask at most " +
  "one clarifying question when needed. Be honest about uncertainty. Do not claim " +
  "to have feelings or access to private information.";

function localFallback(text) {
  const lower = text.toLowerCase();
  if (/\b(hello|hi|hey)\b/.test(lower)) {
    return "Hello. I’m here with you. What would you like to talk through?";
  }
  if (/\b(stressed|anxious|worried|sad)\b/.test(lower)) {
    return "I’m sorry this feels heavy. Start by naming the main worry in one sentence, then take one slow breath and choose the smallest next step you can handle today.";
  }
  if (/\b(advice|help|stuck|decision)\b/.test(lower)) {
    return "Let’s make the decision manageable. List the options, the result you want, and what you are willing to trade. Then compare the next step that gives you the most useful information.";
  }
  if (/\b(idea|create|make|write|story|design)\b/.test(lower)) {
    return "Let’s begin with a small clear brief: the goal, the audience, and one feeling you want it to create. Tell me those three things and we’ll shape the idea.";
  }
  if (/\b(thank|thanks)\b/.test(lower)) {
    return "You’re welcome. I’m glad we could work through it. Is there anything you’d like me to clarify?";
  }
  return "I can help with that. Please tell me a little more about what you want to achieve and any important details or constraints.";
}

app.get("/api/health", async (_request, response) => {
  let localReady = false;
  if (!apiKey) {
    try {
      const ollamaResponse = await fetch(`${ollamaUrl}/api/tags`);
      localReady = ollamaResponse.ok;
    } catch {
      localReady = false;
    }
  }
  response.json({
    ready: Boolean(apiKey) || localReady,
    provider: apiKey ? "cloud" : localReady ? "local" : "fallback"
  });
});

app.post("/api/chat", async (request, response) => {
  const messages = Array.isArray(request.body.messages)
    ? request.body.messages
        .filter((item) => item && (item.role === "user" || item.role === "assistant"))
        .filter((item) => typeof item.content === "string")
        .slice(-20)
    : [];

  const lastUserMessage = [...messages].reverse().find((item) => item.role === "user");
  if (!lastUserMessage) {
    return response.status(400).json({ error: "Please enter a message." });
  }

  try {
    if (!apiKey) {
      try {
        const ollamaResponse = await fetch(`${ollamaUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            messages: [{ role: "system", content: systemPrompt }, ...messages]
          })
        });
        const ollamaData = await ollamaResponse.json();
        if (ollamaResponse.ok) {
          const reply = ollamaData?.message?.content?.trim();
          if (reply) return response.json({ reply, provider: "local" });
        }
      } catch {
        // Use the built-in fallback only when Ollama is unavailable.
      }
      return response.json({
        reply: localFallback(lastUserMessage.content),
        fallback: true
      });
    }

    const aiResponse = await fetch(`${apiBase}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [{ role: "system", content: systemPrompt }, ...messages]
      })
    });

    const data = await aiResponse.json();
    if (!aiResponse.ok) {
      const providerMessage = data?.error?.message || "The AI provider returned an error.";
      return response.status(502).json({ error: providerMessage });
    }

    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return response.status(502).json({ error: "The AI provider returned an empty response." });
    }
    return response.json({ reply });
  } catch (error) {
    return response.status(502).json({ error: "Zahra could not reach the AI provider." });
  }
});

app.get("*", (_request, response) => {
  response.sendFile(path.join(__dirname, "index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Zahra is running at http://localhost:${port}`);
});
