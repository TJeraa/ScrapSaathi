export type Intent =
  | "purchase"
  | "delivery"
  | "deduction"
  | "payment"
  | "correction"
  | "query"
  | "unknown";
export type Fields = {
  supplier?: string;
  material?: string;
  quantity_g?: number;
  rate_paise_per_kg?: number;
  weight_g?: number;
  deduction_g?: number;
  amount_paise?: number;
  final?: boolean;
  target_event_id?: string;
  field?: string;
  value?: number;
  alternatives?: number[];
};
export type Extraction = { intent: Intent; fields: Fields };

export const rupees = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const kilos = (grams: number) =>
  (grams / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 }) + " kg";
const digits = "०१२३४५६७८९੦੧੨੩੪੫੬੭੮੯";
export function normalize(text: string) {
  return text
    .replace(/[०-९੦-੯]/g, (c) => String(digits.indexOf(c) % 10))
    .toLowerCase()
    .replace(/,/g, "");
}
const englishUnits = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const englishTens = ["twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
const numberWord = [...englishUnits,...englishTens,"hundred","thousand"].join("|");
const spokenNumber = new RegExp("\\b(?:"+numberWord+")(?:(?:[- ](?:and )?)(?:"+numberWord+"))*\\b","g");
function englishNumber(phrase: string) {
  let thousands = 0, group = 0;
  for (const word of phrase.split(/[ -]+/)) {
    if (word === "and") continue;
    if (word === "thousand") { thousands += (group || 1) * 1000; group = 0; }
    else if (word === "hundred") group = (group || 1) * 100;
    else group += englishUnits.includes(word) ? englishUnits.indexOf(word) : (englishTens.indexOf(word) + 2) * 10;
  }
  return String(thousands + group);
}
export function sampleExtract(transcript: string): Extraction {
  const spoken: Record<string,string> = {
    "एक":"1","दो":"2","तीन":"3","चार":"4","पाँच":"5","पांच":"5","छह":"6","सात":"7","आठ":"8","नौ":"9","दस":"10","बीस":"20","तीस":"30","चालीस":"40","पचास":"50","साठ":"60","सत्तर":"70","अस्सी":"80","नब्बे":"90",
    "ਇੱਕ":"1","ਇਕ":"1","ਦੋ":"2","ਤਿੰਨ":"3","ਚਾਰ":"4","ਪੰਜ":"5","ਛੇ":"6","ਸੱਤ":"7","ਅੱਠ":"8","ਨੌਂ":"9","ਦਸ":"10","ਵੀਹ":"20","ਤੀਹ":"30","ਚਾਲੀ":"40","ਪੰਜਾਹ":"50",
    "do lakh":"2 lakh","das tonne":"10 tonne","chalis":"40","sau kilo":"100 kilo"
  };
  const pattern = Object.keys(spoken).sort((a,b)=>b.length-a.length).join("|");
  const s = normalize(transcript)
    .replace(spokenNumber, englishNumber)
    .replace(new RegExp("(?<![\\p{L}\\p{M}])("+pattern+")(?![\\p{L}\\p{M}])","gu"), word=>spoken[word])
    .replace(/(\d+(?:\.\d+)?)\s*(?:सौ|ਸੌ)/g,(_,n)=>String(Number(n)*100))
    .replace(/(?:सौ|ਸੌ)(?![\p{L}\p{M}])/gu,"100")
    .replace(/(\d+(?:\.\d+)?)\s*(?:हज़ार|हजार|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ)(?:\s+(\d+))?/g,(_,n,rest)=>String(Number(n)*1000+Number(rest||0)))
    .replace(/(\d+(?:\.\d+)?)\s*(?:lakh|लाख|ਲੱਖ)\s+(\d+)/g,(_,n,rest)=>String(Number(n)*100000+Number(rest)))
    .replace(/₹\s*(\d+(?:\.\d+)?)(?![\d.])(?:\s*(lakh|लाख|ਲੱਖ))?/g, (_,n,scale)=>n+" "+(scale || "rupees"));
  const fields: Fields = {};
  if (/(?:-|\bminus\s+|\bnegative\s+|माइनस\s*|ਮਾਈਨਸ\s*)\d/.test(s) || /\d\s+point\s+\d/.test(s))
    throw new Error("Repeat the amount using a positive number and its unit, or enter the decimal in the update field.");
  let intent: Intent = "unknown";
  if (/\b(correct|correction|instead)\b|नहीं|ਨਹੀਂ/.test(s)) intent = "correction";
  else if (/baaki|बाकी|ਬਾਕੀ|balance|owe|outstanding|कितना पैसा/.test(s))
    intent = "query";
  else if (/de diye|दे दिये|दे दिए|दिये|दिए|ਦਿੱਤੇ|paid|payment|भुगतान/.test(s))
    intent = "payment";
  else if (/impurity|katauti|कटौती|ਕਟੌਤੀ|deduct|मिलावट/.test(s))
    intent = "deduction";
  else if (/gaadi|गाड़ी|ਗੱਡੀ|net weight|received|delivery|पहुंच|ਆ ਗਈ/.test(s))
    intent = "delivery";
  else if (/khareeda|kharida|खरीदा|खरीदे|ਖਰੀਦ|purchase|bought|rate|हिसाब से/.test(s))
    intent = "purchase";
  if (/sharma traders|sharma ji|शर्मा जी|ਸ਼ਰਮਾ ਜੀ/.test(s)) fields.supplier = "Sharma Traders";
  else if (/sharma steel/.test(s)) fields.supplier = "Sharma Steel";
  else if (/\bsharma\b|शर्मा|ਸ਼ਰਮਾ/.test(s)) fields.supplier = "Sharma";
  else if (/kumar|कुमार/.test(s)) fields.supplier = "Kumar Metals";
  else if (/gill|गिल|ਗਿੱਲ/.test(s)) fields.supplier = "Gill Scrap Co.";
  else if (/singh metals/.test(s)) fields.supplier = "Singh Metals";
  else if (/singh scrap/.test(s)) fields.supplier = "Singh Scrap";
  else if (/singh|सिंह|ਸਿੰਘ/.test(s)) fields.supplier = "Singh";
  {
    const named = transcript.match(new RegExp("\\b(?:from|paid|owe)\\s+(?!(?:"+numberWord+"|a|the|my|rs|rupees|inr)\\b)([\\p{L}\\p{M}][\\p{L}\\p{M} .&'-]{0,80}?)(?=\\s+(?:at|for|rs\\b|rupees|inr|a balance|"+numberWord+"|\\d+)(?:\\b|$)|[?.,]|$)", "iu"))
      || transcript.match(/^([\p{L}\p{M}][\p{L}\p{M} .&'-]{0,80}?)\s+(?:se|ko|से|को|ਤੋਂ|ਨੂੰ)\s/iu);
    if (named && !/^(sharma ji|शर्मा जी|ਸ਼ਰਮਾ ਜੀ)$/iu.test(named[1].trim())) fields.supplier = named[1].trim();
  }
  if (/loha|लोहा|ਲੋਹਾ|iron/.test(s)) fields.material = "Iron scrap";
  else if (/steel|स्टील|ਸਟੀਲ/.test(s)) fields.material = "Steel scrap";
  else if (/copper|तांबा|ਤਾਂਬਾ/.test(s)) fields.material = "Copper scrap";
  const matches = [
    ...s.matchAll(
      /(\d+(?:\.\d+)?)\s*(tonnes?|tons?|टन|ਟਨ|kg|kilo|किलो|ਕਿਲੋ|lakh|लाख|ਲੱਖ|rupees?|rupaye|रुपये|रुपए|ਰੁਪਏ|₹)?/g,
    ),
  ].filter((x) => x[2]);
  const ambiguous = s.match(
    /(\d+)\s*(?:or|या|ਜਾਂ)\s*(\d+)\s*(tonnes?|tons?|टन|ਟਨ|kg|kilo|किलो|ਕਿਲੋ)/,
  );
  if (ambiguous) {
    const factor = /ton|टन|ਟਨ/.test(ambiguous[3]) ? 1000000 : 1000;
    fields.alternatives = [
      Number(ambiguous[1]) * factor,
      Number(ambiguous[2]) * factor,
    ];
  }
  const weight = matches.find((x) => /ton|टन|ਟਨ|kg|kilo|किलो|ਕਿਲੋ/.test(x[2]));
  const money = matches.find((x) =>
    /lakh|लाख|ਲੱਖ|rupee|rupaye|रुपये|रुपए|ਰੁਪਏ|₹/.test(x[2]),
  );
  if (weight) {
    const g = Math.round(
      Number(weight[1]) * (/ton|टन|ਟਨ/.test(weight[2]) ? 1000000 : 1000),
    );
    if (intent === "purchase") fields.quantity_g = g;
    else if (intent === "deduction") fields.deduction_g = g;
    else fields.weight_g = g;
  }
  if (ambiguous) {
    if (intent === "purchase") delete fields.quantity_g;
    else if (intent === "delivery") delete fields.weight_g;
  }
  if (money) {
    let p = Math.round(
      Number(money[1]) * (/lakh|लाख|ਲੱਖ/.test(money[2]) ? 10000000 : 100),
    );
    if (intent === "payment") fields.amount_paise = p;
    else if (intent === "purchase") fields.rate_paise_per_kg = p;
    else if (intent === "correction") {
      fields.field = /rate|रेट/.test(s)
        ? "rate_paise_per_kg"
        : /payment|paid/.test(s)
          ? "amount_paise"
          : "weight_g";
      fields.value = p;
    }
  }
  if (intent === "correction" && weight) {
    fields.field = /deduct|impurity|कटौती/.test(s)
      ? "deduction_g"
      : /agreement|agreed|खरीद/.test(s)
        ? "agreed_g"
        : "weight_g";
    fields.value = fields.weight_g || fields.quantity_g || fields.deduction_g;
  }
  if (/final|आखिरी|आख़िरी|ਅਖੀਰ/.test(s)) fields.final = true;
  if (/partial|और.*आ|ਹੋਰ/.test(s)) fields.final = false;
  return { intent, fields };
}

export type AgreementRow = {
  id: string;
  supplier_id: string;
  supplier: string;
  material: string;
  agreed_g: number;
  rate_paise_per_kg: number;
  source_transcript: string;
  created_at: string;
};
export type EventRow = {
  id: string;
  agreement_id: string;
  kind: string;
  data: string;
  source_transcript: string;
  created_at: string;
};
export function weightValue(grams: number, rate: number) {
  if (![grams,rate].every(n => Number.isSafeInteger(n) && n >= 0))
    throw new Error("Enter a weight and rate within the supported range.");
  const value = Number((BigInt(grams) * BigInt(rate) + 500n) / 1000n);
  if (!Number.isSafeInteger(value)) throw new Error("This amount exceeds the ledger limit.");
  return value;
}
export function project(agreement: AgreementRow, events: EventRow[]) {
  let agreed_g = agreement.agreed_g,
    rate_paise_per_kg = agreement.rate_paise_per_kg;
  const effective = new Map<string, Record<string, any>>();
  for (const e of events)
    if (e.kind !== "correction") effective.set(e.id, JSON.parse(e.data));
  for (const e of events)
    if (e.kind === "correction") {
      const d = JSON.parse(e.data);
      if (d.target_event_id === "agreement") {
        if (d.field === "agreed_g") agreed_g = d.value;
        if (d.field === "rate_paise_per_kg") rate_paise_per_kg = d.value;
      } else {
        const target = effective.get(d.target_event_id);
        if (target) target[d.field] = d.value;
      }
    }
  let delivered_g = 0,
    deduction_g = 0,
    paid_paise = 0,
    final = false;
  for (const e of events) {
    if (e.kind === "correction") continue;
    const d = effective.get(e.id) || {};
    if (e.kind === "delivery") {
      delivered_g += Number(d.weight_g) || 0;
      final = final || !!d.final;
    }
    if (e.kind === "deduction") deduction_g += Number(d.deduction_g) || 0;
    if (e.kind === "payment") paid_paise += Number(d.amount_paise) || 0;
  }
  const payable_g = Math.max(0, delivered_g - deduction_g);
  if (![paid_paise, deduction_g, delivered_g].every(Number.isSafeInteger))
    throw new Error("The total exceeds the ledger limit.");
  const expected_paise = weightValue(agreed_g, rate_paise_per_kg);
  const delivered_paise = weightValue(delivered_g, rate_paise_per_kg);
  const payable_paise = weightValue(payable_g, rate_paise_per_kg);
  const balance_paise = payable_paise - paid_paise;
  return {
    ...agreement,
    agreed_g,
    rate_paise_per_kg,
    events,
    delivered_g,
    deduction_g,
    payable_g,
    paid_paise,
    expected_paise,
    delivered_paise,
    payable_paise,
    balance_paise,
    shortfall_g: Math.max(0, agreed_g - delivered_g),
    final,
    status:
      delivered_g === 0
        ? "Awaiting delivery"
        : !final
          ? "Partially delivered"
          : balance_paise <= 0
            ? "Settled"
            : "Awaiting settlement",
  };
}
