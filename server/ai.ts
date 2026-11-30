import { sampleExtract, type Extraction } from "./domain.ts";
import type { Db } from "./db.ts";

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    intent: {
      type: "string",
      enum: [
        "purchase",
        "delivery",
        "deduction",
        "payment",
        "correction",
        "query",
        "unknown",
      ],
    },
    supplier: { type: ["string", "null"] },
    material: { type: ["string", "null"] },
    quantity_kg: { type: ["number", "null"] },
    rate_rupees_per_kg: { type: ["number", "null"] },
    weight_kg: { type: ["number", "null"] },
    deduction_kg: { type: ["number", "null"] },
    amount_rupees: { type: ["number", "null"] },
    final: { type: ["boolean", "null"] },
    correction_field: {
      type: ["string", "null"],
      enum: ["quantity", "rate", "weight", "deduction", "payment", null],
    },
    correction_value: { type: ["number", "null"] },
  },
  required: [
    "intent",
    "supplier",
    "material",
    "quantity_kg",
    "rate_rupees_per_kg",
    "weight_kg",
    "deduction_kg",
    "amount_rupees",
    "final",
    "correction_field",
    "correction_value",
  ],
};
export async function extract(
  transcript: string,
  mode: string,
  db: Db,
): Promise<Extraction> {
  if (mode === "sample" || mode === "device") return sampleExtract(transcript);
  if (!process.env.ANTHROPIC_API_KEY)
    throw new Error(
      "Live interpretation needs ANTHROPIC_API_KEY. Choose device dictation or add the key on the server.",
    );
  const names = (
    db.prepare("SELECT name FROM suppliers").all() as { name: string }[]
  ).map((s) => s.name);
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5",
      max_tokens: 768,
      system: `Extract only stated facts from scrap-trade speech in Hindi, Punjabi, English, or mixed speech. Supplier names already in the yard: ${names.join(", ")}. Use null for unknowns. Numbers must be numeric. For corrections identify the field and replacement value. Never invent a supplier, agreement, or amount. A balance question is query. A payment means money was already paid.`,
      messages: [{ role: "user", content: transcript }],
      output_config: { format: { type: "json_schema", schema } },
    }),
  });
  if (!response.ok)
    throw new Error(
      `Model request failed (${response.status}). Check ANTHROPIC_API_KEY or use Sample mode.`,
    );
  const data: any = await response.json();
  if (data.stop_reason !== "end_turn") throw new Error("Claude could not finish interpreting this update. Please retry or rephrase it.");
  const content = data.content?.find((block: {type: string}) => block.type === "text")?.text;
  if (!content)
    throw new Error("The model returned no interpretation. Try again.");
  const v = JSON.parse(content);
  const f: any = {};
  if (v.supplier) f.supplier = v.supplier;
  if (v.material) f.material = v.material;
  if (v.quantity_kg != null) f.quantity_g = Math.round(v.quantity_kg * 1000);
  if (v.rate_rupees_per_kg != null)
    f.rate_paise_per_kg = Math.round(v.rate_rupees_per_kg * 100);
  if (v.weight_kg != null) f.weight_g = Math.round(v.weight_kg * 1000);
  if (v.deduction_kg != null) f.deduction_g = Math.round(v.deduction_kg * 1000);
  if (v.amount_rupees != null)
    f.amount_paise = Math.round(v.amount_rupees * 100);
  if (v.final != null) f.final = v.final;
  if (v.correction_field) {
    f.field = {
      quantity: "agreed_g",
      rate: "rate_paise_per_kg",
      weight: "weight_g",
      deduction: "deduction_g",
      payment: "amount_paise",
    }[v.correction_field as string];
    f.value = Math.round(
      v.correction_value *
        (["agreed_g", "weight_g", "deduction_g"].includes(f.field)
          ? 1000
          : 100),
    );
  }
  return { intent: v.intent, fields: f };
}
export async function transcribe(audio: Buffer, mime: string) {
  if (!process.env.SARVAM_API_KEY)
    throw new Error(
      "Live microphone needs SARVAM_API_KEY. Switch to Sample mode or add it to .env.",
    );
  if (!audio.length)
    throw new Error("No audio was captured. Try again or type the update.");
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(audio)], { type: mime || "audio/webm" }),
    mime.startsWith("audio/mp4") ? "recording.mp4" : mime.startsWith("audio/ogg") ? "recording.ogg" : "recording.webm",
  );
  form.append("model", "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", "unknown");
  const response = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw new Error(
      `Speech service failed (${response.status}). Keep the recording short and retry, or type the update.`,
    );
  const data: any = await response.json();
  if (!data.transcript?.trim())
    throw new Error(
      "No words were heard. Move closer to the phone or type the update.",
    );
  return data.transcript as string;
}
