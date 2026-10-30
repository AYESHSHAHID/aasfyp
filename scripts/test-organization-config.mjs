import assert from "node:assert/strict";

const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function request(path, options = {}, cookie = "") {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (cookie) headers.set("Cookie", cookie);
  if (options.body && typeof options.body !== "string") {
    headers.set("Content-Type", "application/json");
    options.body = JSON.stringify(options.body);
  }
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const setCookie = response.headers.get("set-cookie");
  const token = setCookie?.match(/^aas_session=([^;]+)/)?.[1];
  return { response, body: await response.json().catch(() => null), cookie: token ? `aas_session=${token}` : cookie };
}

function expectStatus(result, expected, label) {
  assert.equal(result.response.status, expected, `${label}: expected ${expected}, got ${result.response.status}`);
}

const first = await request("/api/auth", { method: "POST", body: { mode: "register", email: `phase6-first-${suffix}@example.com`, password: "phase-6-test-password", name: "Phase 6 First" } });
expectStatus(first, 201, "first registration");
const second = await request("/api/auth", { method: "POST", body: { mode: "register", email: `phase6-second-${suffix}@example.com`, password: "phase-6-test-password", name: "Phase 6 Second" } });
expectStatus(second, 201, "second registration");

const firstWrite = await request("/api/settings/config", { method: "PUT", body: { brandName: "First Organization", language: "en-US", tone: "direct", allowedIntegrations: ["calendar"], memoryRetention: { mode: "days", days: 30 } } }, first.cookie);
expectStatus(firstWrite, 200, "first configuration write");
const secondWrite = await request("/api/settings/config", { method: "PUT", body: { brandName: "Second Organization", language: "en-GB", tone: "warm", allowedIntegrations: ["social"], memoryRetention: { mode: "forever", days: null } } }, second.cookie);
expectStatus(secondWrite, 200, "second configuration write");

const firstRead = await request("/api/settings/config", {}, first.cookie);
const secondRead = await request("/api/settings/config", {}, second.cookie);
expectStatus(firstRead, 200, "first configuration read");
expectStatus(secondRead, 200, "second configuration read");
assert.equal(firstRead.body.data.config.brandName, "First Organization");
assert.equal(secondRead.body.data.config.brandName, "Second Organization");
assert.notDeepEqual(firstRead.body.data.config, secondRead.body.data.config, "organizations must have isolated configuration");

const anonymous = await request("/api/settings/config");
expectStatus(anonymous, 401, "anonymous configuration read");

console.log("Phase 6 organization configuration isolation checks passed.");
