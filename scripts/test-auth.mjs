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
  const nextCookie = setCookie?.match(/^aas_session=([^;]+)/)?.[1];
  return {
    response,
    body: await response.json().catch(() => null),
    cookie: nextCookie ? `aas_session=${nextCookie}` : cookie,
  };
}

function expectStatus(result, expected, label) {
  assert.equal(result.response.status, expected, `${label}: expected ${expected}, got ${result.response.status}`);
}

const anonymousTasks = await request("/api/tasks");
expectStatus(anonymousTasks, 401, "anonymous resource access");

const ownerEmail = `phase3-owner-${suffix}@example.com`;
const secondEmail = `phase3-second-${suffix}@example.com`;
const password = "phase-3-test-password";
const ownerRegistration = await request("/api/auth", {
  method: "POST",
  body: { mode: "register", email: ownerEmail, password, name: "Phase 3 Owner" },
});
expectStatus(ownerRegistration, 201, "owner registration");
assert(ownerRegistration.cookie.includes("aas_session="), "registration should set a session cookie");

const ownerAuth = await request("/api/auth", {}, ownerRegistration.cookie);
expectStatus(ownerAuth, 200, "owner session lookup");
assert.equal(ownerAuth.body.data.authenticated, true);
const ownerOrganization = ownerAuth.body.data.organization.slug;

const ownerTasks = await request("/api/tasks?organizationId=forged-organization", {}, ownerRegistration.cookie);
expectStatus(ownerTasks, 200, "session-scoped resource access");
assert(Array.isArray(ownerTasks.body.data), "resource response should be an array");

const secondRegistration = await request("/api/auth", {
  method: "POST",
  body: { mode: "register", email: secondEmail, password, name: "Phase 3 Second User" },
});
expectStatus(secondRegistration, 201, "second registration");
const secondAuth = await request("/api/auth", {}, secondRegistration.cookie);
expectStatus(secondAuth, 200, "second session lookup");
assert.notEqual(secondAuth.body.data.organization.slug, ownerOrganization, "users must receive separate organizations");

const roleChange = await request("/api/auth/memberships", {
  method: "PATCH",
  body: { email: ownerEmail, role: "viewer" },
}, ownerRegistration.cookie);
expectStatus(roleChange, 200, "owner role change");
assert.equal(roleChange.body.data.role, "viewer");

const deniedSettingsWrite = await request("/api/settings/config", {
  method: "PUT",
  body: {},
}, ownerRegistration.cookie);
expectStatus(deniedSettingsWrite, 403, "viewer settings write");

const ownerLogout = await request("/api/auth", { method: "DELETE" }, ownerRegistration.cookie);
expectStatus(ownerLogout, 200, "owner logout");
const loggedOutTasks = await request("/api/tasks", {}, ownerRegistration.cookie);
expectStatus(loggedOutTasks, 401, "logged-out resource access");

console.log(`Phase 3 auth integration checks passed for ${ownerOrganization} and a separate organization.`);
