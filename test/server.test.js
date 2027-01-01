const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const http = require("node:http");
const path = require("node:path");
const test = require("node:test");

async function availablePort() {
  const server = http.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

test("serves the site, validates messages, and forwards chat to OpenAI-compatible APIs", async (t) => {
  let upstreamRequest;
  const upstream = http.createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/v1/models") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ data: [{ id: "test-model" }] }));
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    upstreamRequest = {
      authorization: request.headers.authorization,
      body: JSON.parse(Buffer.concat(chunks).toString())
    };
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({
      choices: [{ message: { content: "Try one focused task at a time." } }]
    }));
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");

  const port = await availablePort();
  const appProcess = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    cwd: path.join(__dirname, ".."),
    env: {
      ...process.env,
      PORT: String(port),
      OPENAI_API_KEY: "test-only-key",
      OPENAI_BASE_URL: `http://127.0.0.1:${upstream.address().port}/v1`,
      OPENAI_MODEL: "test-model"
    },
    stdio: "ignore"
  });

  t.after(async () => {
    if (appProcess.exitCode === null) {
      appProcess.kill("SIGTERM");
      await once(appProcess, "exit");
    }
    await new Promise((resolve, reject) => upstream.close((error) => error ? reject(error) : resolve()));
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      ready = response.ok;
      if (ready) break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  assert.equal(ready, true, "server should start and expose its health endpoint");

  const status = await fetch(`${baseUrl}/api/status`);
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), {
    app: "online",
    ai: "ready",
    provider: "cloud_ready"
  });

  const page = await fetch(baseUrl);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Ask Zahra/);

  const invalid = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [] })
  });
  assert.equal(invalid.status, 400);

  const missingRoute = await fetch(`${baseUrl}/api/missing`);
  assert.equal(missingRoute.status, 404);
  assert.match(missingRoute.headers.get("content-type"), /application\/json/);

  const chat = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "How can I focus?" }] })
  });
  assert.equal(chat.status, 200);
  assert.deepEqual(await chat.json(), {
    reply: "Try one focused task at a time.",
    provider: "cloud",
    sources: []
  });
  assert.equal(upstreamRequest.authorization, "Bearer test-only-key");
  assert.equal(upstreamRequest.body.model, "test-model");
  assert.equal(upstreamRequest.body.messages[0].role, "system");
  assert.equal(upstreamRequest.body.messages.at(-1).content, "How can I focus?");

  const currentQuestion = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "What is the latest news today?" }] })
  });
  assert.equal(currentQuestion.status, 200, "chat should remain available when live search is not configured");
  assert.match(upstreamRequest.body.messages[0].content, /LIVE WEB SEARCH IS NOT CONFIGURED/);
});
