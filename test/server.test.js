const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const http = require("node:http");
const path = require("node:path");
const vm = require("node:vm");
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
    if (request.method === "GET" && request.url === "/auth/v1/user") {
      assert.equal(request.headers.apikey, "test-publishable-key");
      assert.equal(request.headers.authorization, "Bearer test-user-token");
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({
        id: "00000000-0000-4000-8000-000000000001",
        email: "member@example.com",
        email_confirmed_at: "2027-01-01T00:00:00Z"
      }));
      return;
    }
    if (request.method === "GET" && request.url.startsWith("/rest/v1/businesses?")) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify([{
        id: "00000000-0000-4000-8000-000000000002",
        name: "Test Hair Studio",
        category: "salon",
        description: "Friendly local hair salon.",
        public_email: "hello@example.com",
        public_phone: "02000000000",
        address: "London"
      }]));
      return;
    }
    if (request.method === "GET" && request.url.startsWith("/rest/v1/business_services?")) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify([{ name: "Wash and cut", description: "Wash, cut and finish", duration_minutes: 45, price_gbp: 35 }]));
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
      OPENAI_MODEL: "test-model",
      SUPABASE_URL: `http://127.0.0.1:${upstream.address().port}`,
      SUPABASE_PUBLISHABLE_KEY: "test-publishable-key"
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

  const anonymousAccount = await fetch(`${baseUrl}/api/account`);
  assert.equal(anonymousAccount.status, 401, "account endpoint must reject anonymous visitors");

  const authenticatedAccount = await fetch(`${baseUrl}/api/account`, {
    headers: { Authorization: "Bearer test-user-token" }
  });
  assert.equal(authenticatedAccount.status, 200);
  assert.deepEqual(await authenticatedAccount.json(), {
    id: "00000000-0000-4000-8000-000000000001",
    email: "member@example.com",
    email_verified: true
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

  const businessChat = await fetch(`${baseUrl}/api/business-chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug: "test-hair-studio", messages: [{ role: "user", content: "How much is a wash and cut?" }] })
  });
  assert.equal(businessChat.status, 200);
  assert.deepEqual(await businessChat.json(), { reply: "Try one focused task at a time." });
  assert.match(upstreamRequest.body.messages[0].content, /Test Hair Studio/);
  assert.match(upstreamRequest.body.messages[0].content, /Wash and cut/);
  assert.match(upstreamRequest.body.messages[0].content, /Do not invent opening hours/);
});

test("homepage inline JavaScript parses without syntax errors", () => {
  const html = require("node:fs").readFileSync(path.join(__dirname, "..", "site", "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const inlineScripts = scripts.filter((match) => !/\bsrc\s*=/.test(match[1]) && !/\btype\s*=\s*["']module["']/i.test(match[1]) && !/application\/ld\+json/i.test(match[1]));
  assert.ok(inlineScripts.length > 0, "homepage should contain its application script");
  inlineScripts.forEach((match, index) => {
    new vm.Script(match[2], { filename: `homepage-inline-${index + 1}.js` });
  });
});


test("live Stripe checkout stays closed until explicit launch and tax confirmations", () => {
  const source = require("node:fs").readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  assert.match(source, /STRIPE_LIVE_CHECKOUT_ENABLED === "true"/);
  assert.match(source, /STRIPE_TAX_CONFIGURATION_CONFIRMED === "true"/);
  assert.match(source, /stripeMode !== "live" \|\| \(stripeLiveCheckoutEnabled && stripeTaxConfigurationConfirmed\)/);
  assert.match(source, /"automatic_tax\[enabled\]": "true"/);
});
