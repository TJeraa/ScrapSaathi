import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../server/db.ts";
import { extract } from "../server/ai.ts";

test("Haiku Messages API requests structured JSON and preserves payment units", async (t) => {
  const db = openDb(":memory:");
  const original = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "local-fixture";
  t.after(() => {
    db.close();
    if (original === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = original;
  });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(new Headers(options.headers).get("x-api-key"), "local-fixture");
    const request = JSON.parse(String(options.body));
    assert.equal(request.model, process.env.ANTHROPIC_MODEL || "claude-haiku-4-5");
    assert.equal(request.output_config.format.type, "json_schema");
    assert.equal(request.messages[0].content, "Paid Sharma 2 lakh");
    return Response.json({
      stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify({ intent: "payment", supplier: "Sharma Traders", amount_rupees: 200000 }) }]
    });
  });
  const result = await extract("Paid Sharma 2 lakh", "live", db);
  assert.equal(result.intent, "payment");
  assert.equal(result.fields.amount_paise, 20000000);
});
