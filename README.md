# Zahra

Zahra is a warm, welcoming conversational assistant for curiosity, advice, and information.

Zahra is a real AI chat app. The Node.js server connects to OpenAI (or an OpenAI-compatible provider); it can also use a local Ollama model. No fake sample responses are shown when a provider is missing or unavailable.

## Run locally

Install dependencies and start the app:

```bash
npm install
npm start
```

Open `http://localhost:4173`.

### Use your own local brain

Install Ollama and start a model:

```bash
ollama pull qwen2.5:3b
ollama serve
npm start
```

Zahra automatically checks Ollama at `http://127.0.0.1:11434`. To use another local model or address:

```bash
OLLAMA_MODEL=llama3.2:3b OLLAMA_URL=http://127.0.0.1:11434 npm start
```

### Connect OpenAI

Create an API key at https://platform.openai.com/api-keys, copy `.env.example` to `.env`, replace the placeholder, and start:

```bash
cp .env.example .env
npm start
```

## Accounts and memberships

The live frontend uses Supabase Auth for email/password registration, sign-in, email confirmation, and password recovery. The public publishable key is intentionally used in the browser; database access is protected by Row Level Security. The backend verifies signed-in sessions against Supabase Auth.

The production database schema is tracked in `supabase/migrations/`. A custom SMTP provider is configured in Supabase Authentication settings, and the site operator has confirmed that email delivery works. Before public launch, complete an end-to-end test of account registration, email confirmation, sign-in, and password recovery with a real test account. Supabase's default email sender is restricted and intended for development.

Paid memberships remain closed until Stripe Checkout, signature-verified webhooks, and server-side entitlements are connected and tested in Stripe Test mode. Never put Stripe secret keys or Supabase service-role keys in browser code, Git, or chat.

## Deploy the live website

This app needs a Node.js host; GitHub Pages only serves static files and cannot run Zahra’s chat API. The included `render.yaml` configures a Render web service:

1. In Render, choose **New → Blueprint** and connect this repository.
2. Set `OPENAI_API_KEY` when Render asks for the secret. Never commit the key or put it in browser code.
3. Deploy. Render builds with `npm ci`, starts the Node server, and uses `/api/health` for its health check.

OpenAI API usage may require billing and is separate from a ChatGPT subscription.


## Install and learning

- Website: https://zahra-ai-home.onrender.com/
- Reading Room: https://zahra-ai-home.onrender.com/reading.html
- Privacy notice: https://zahra-ai-home.onrender.com/privacy.html
- On Android Chrome, open the website menu and choose **Install app** or **Add to Home screen**.
- On iPhone Safari, use **Share → Add to Home Screen**.
- The native Android app is an early preview build; it includes chat, device text-to-speech, optional offline English speech recognition, and a link to the Reading Room. It is not yet a signed Google Play release.

## Store release checklist

A production Google Play release still needs the owner's verified Play Console account, a signed Android App Bundle, store listing assets, privacy/data-safety declarations, content rating and target-audience declarations, policy review, and Play's testing requirements where applicable. Do not upload the debug APK as a production release.
