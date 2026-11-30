import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL(process.argv[2] || "https://localhost:4443").origin;
async function openYard() {
  const response = await fetch(base + "/api/state");
  assert.equal(response.status, 200);
  const state = await response.json();
  assert.equal(state.publicDemo, true);
  assert.equal(state.providers.speech, false);
  assert.equal(state.providers.model, false);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /; Secure;/);
  assert.match(cookie, /; HttpOnly;/);
  return { state, cookie: cookie.split(";")[0] };
}
const first = await openYard(), second = await openYard();
assert.notEqual(first.cookie, second.cookie);
const headers = { Cookie: first.cookie, Origin: base, "Content-Type": "application/json" };
const propose = await fetch(base + "/api/interpret", { method: "POST", headers, body: JSON.stringify({
  mode: "device", transcript: "Bought ten tons of iron from Harbor Metals at forty rupees per kg",
}) });
assert.equal(propose.status, 200);
const { draft } = await propose.json();
const saved = await fetch(base + "/api/drafts/" + draft.id + "/save", { method: "POST", headers, body: JSON.stringify({ reviewKey: draft.reviewKey }) });
assert.equal(saved.status, 200);
const updated = await fetch(base + "/api/state", { headers: { Cookie: first.cookie } }).then(r => r.json());
const independent = await fetch(base + "/api/state", { headers: { Cookie: second.cookie } }).then(r => r.json());
assert.equal(updated.agreements.length, first.state.agreements.length + 1);
assert.deepEqual(independent.agreements, second.state.agreements);
const clip = await readFile(new URL("./fixtures/balance-question.webm", import.meta.url));
const words = await fetch(base + "/api/device-transcribe", { method: "POST", headers: {
  Cookie: first.cookie, Origin: base, "X-Yard-Language": "en", "Content-Type": "audio/webm",
}, body: clip });
assert.equal(words.status, 200);
assert.match((await words.json()).transcript, /balance/i);
console.log("HTTPS, separate visitor ledgers, confirmed save and local speech passed.");
