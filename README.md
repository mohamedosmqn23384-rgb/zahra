# Zahra

Zahra is a warm, welcoming conversational assistant for curiosity, advice, and information.

The site uses a Node.js chat API and can run with an Ollama model as Zahra’s local brain. It can also use OpenAI or a compatible chat-completions provider. Until one is configured, it uses a small built-in fallback response system.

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

### Optional cloud provider

Create an API key at https://platform.openai.com/api-keys, copy `.env.example` to `.env`, replace the placeholder, and start:

```bash
cp .env.example .env
npm start
```

## Publish

The GitHub Actions workflow in `.github/workflows/pages.yml` deploys the site to GitHub Pages when changes are pushed to `main`. Enable GitHub Pages for this repository with **Build and deployment → GitHub Actions** in the repository settings.
