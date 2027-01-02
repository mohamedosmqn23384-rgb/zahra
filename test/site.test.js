const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const site = path.join(__dirname, "..", "site");
const read = (name) => fs.readFileSync(path.join(site, name), "utf8");

test("reading room is linked from the homepage and sitemap", () => {
  const home = read("index.html");
  const sitemap = read("sitemap.xml");
  assert.match(home, /href=["']\/reading\.html["']/);
  assert.match(sitemap, /https:\/\/zahra-ai-home\.onrender\.com\/reading\.html/);
  assert.match(sitemap, /https:\/\/zahra-ai-home\.onrender\.com\/business\.html/);
});

test("reading room includes original stories, read-aloud and learning exercises", () => {
  const html = read("reading.html");
  for (const phrase of ["The Seed That Would Not Give Up", "The Moonlit Library", "A Map for Sami", "English practice", "Maths practice"]) {
    assert.ok(html.includes(phrase), `missing reading-room content: ${phrase}`);
  }
  for (const id of ["story-seed", "story-library", "story-map", "check-english", "check-vocab", "check-maths"]) {
    assert.ok(html.includes(id), `missing learning control: ${id}`);
  }
  assert.match(html, /parent, carer or teacher should stay involved/i);
  assert.match(html, /does not ask children to enter names or personal details/i);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "reading room should include its learning interactions");
  for (const script of scripts) new vm.Script(script[1]);
});

test("Google advertising scripts stay disabled until consent setup is verified", () => {
  const pages = ["index.html", "privacy.html", "advertising.html", "partners.html", "guides.html", "reading.html"];
  for (const page of pages) {
    const html = read(page);
    assert.doesNotMatch(html, /<script[^>]+src=["\']https:\/\/pagead\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/i, `advertising loader must stay disabled on ${page} until consent setup is verified`);
  }
  assert.match(read("advertising.html"), /Advertising is temporarily paused/i);
});

test("privacy notice explains Zahra Business customer data", () => {
  const privacy = read("privacy.html");
  assert.match(privacy, /Zahra Business profiles and customer requests/);
  assert.match(privacy, /Customer requests are not confirmed bookings/);
  assert.match(privacy, /automatic email notifications are not currently enabled/);
});

test("Zahra Business page includes owner and customer workflows with parseable module JavaScript", () => {
  const html = read("business.html");
  for (const id of ["business-form", "service-form", "request-list", "business-chat-form", "booking-form", "enquiry-form"]) {
    assert.ok(html.includes(id), `missing business workflow: ${id}`);
  }
  assert.match(html, /request has been sent\. The business must confirm it/);
  assert.match(html, /It is not confirmed until the owner replies/);
  assert.match(html, /automatically checks for new requests about once a minute/);
  const module = html.match(/<script type="module">([\s\S]*?)<\/script>/i);
  assert.ok(module, "business page should include its account-aware application module");
  const source = module[1].replace(/^\s*import\s+\{[^}]+\}\s+from\s+["'][^"']+["'];\s*/m, "");
  new vm.Script("async function __businessModuleSyntaxCheck(){\n" + source + "\n}", { filename: "business-page-module.js" });
});

test("Stripe webhook timestamp validation uses decimal digits and ignores processed duplicate events", () => {
  const server = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  assert.ok(server.includes("!/^\\d+$/.test(timestamp)"), "webhook timestamp must be checked as decimal digits");
  assert.match(server, /priorEvents\?\.length\) return response\.json\(\{ received: true, duplicate: true \}\)/);
});

test("installable website manifest and service-worker shell assets exist", () => {
  const home = read("index.html");
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const worker = read("sw.js");
  assert.match(home, /rel=["']manifest["']/);
  assert.match(home, /serviceWorker\.register\(["']\/sw\.js["']\)/);
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);
  assert.ok(manifest.shortcuts?.some(item => item.url === "/reading.html"), "manifest should offer a Reading Room shortcut");
  assert.ok(worker.includes("./reading.html"), "offline shell should include the Reading Room");
  assert.ok(fs.existsSync(path.join(site, "icon.svg")));
  const shell = worker.match(/const SHELL = \[(.*?)\];/s);
  assert.ok(shell, "service worker should declare its offline shell");
  for (const asset of [...shell[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1])) {
    assert.ok(fs.existsSync(path.join(site, asset.replace(/^\.\//, ""))), `missing offline shell asset: ${asset}`);
  }
});

test("voice controller parses and avoids rapid microphone retry loops", () => {
  const voice = read("voice.js");
  new vm.Script(voice, { filename: "voice.js" });
  assert.match(voice, /The microphone could not start\. Tap Start hands-free to try again\./);
  assert.doesNotMatch(voice, /setTimeout\(startRecognition,\s*900\)/);
  assert.doesNotMatch(voice, /zahra-mic-pulse/);
  assert.match(voice, /utterance\.rate = 0\.91/);
  assert.match(voice, /utterance\.pitch = 1\.04/);
  assert.match(voice, /utterance\.volume = 0\.94/);
});
