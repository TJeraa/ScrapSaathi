import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// The WebM/Opus fixture is synthetic English speech asking "What is my balance?"
const base = "http://127.0.0.1:" + (process.env.YARD_DEMO_PORT || "4180");
const state = await fetch(base + "/api/state").then(response => response.json());
assert.equal(state.privateYard, false, "Run this check against the Docker demo.");
assert.equal(state.providers.localSpeech, true, "Start the bundled speech service.");
const clip = await readFile(new URL("./fixtures/balance-question.webm", import.meta.url));
const speech = await fetch(base + "/api/device-transcribe", {
  method: "POST",
  headers: { "Content-Type": "audio/webm", "X-Yard-Language": "en" },
  body: clip,
});
assert.ok(speech.ok, "Local transcription failed with status " + speech.status);
const { transcript } = await speech.json();
assert.match(transcript, /balance/i);
const deal = state.agreements[0];
const result = await fetch(base + "/api/interpret", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ transcript, mode: "device", contextId: deal.id }),
}).then(response => response.json());
assert.equal(result.kind, "answer");
assert.equal(result.supplier.id, deal.supplier_id);
assert.equal(result.balance_paise, state.agreements
  .filter(item => item.supplier_id === deal.supplier_id)
  .reduce((total, item) => total + item.balance_paise, 0));
console.log("Audio → transcript → confirmed supplier balance passed.");
