# ScrapSaathi

A voice ledger for one scrap-yard owner. Record a purchase, weighbridge receipt, impurity deduction and past payment, then ask what remains payable. Each change goes through a review. The confirmed agreement, its source words and later corrections stay in SQLite.

## Open the Round 2 demo

Install Docker with Compose. From the extracted project directory, run:

```sh
docker compose up --build
```

Open **http://127.0.0.1:4180**. A fresh checkout also works with plain `docker compose up`, without an account, an API key or a .env file. The first build needs internet to download dependencies and the English and Hindi speech models. Wait until the yard and speech services are healthy (`docker compose ps`). After building, the bundled speech service can run locally without internet. Stop with `docker compose down`. The named demo volume retains confirmed entries between runs. YARD_DEMO_PORT overrides 4180.

Use **Speak** in the middle of the phone toolbar. Tap the microphone, speak a short update, and tap again to finish. Check the supplier, weight and rate. Correct a misheard name with **Correct values**. After review, tap **Save confirmed record** or say “save this record.” Recording a payment documents money already paid. For keyboard dictation, focus **Type an update**, dictate with Wispr Flow, then choose **Review**. [Wispr Flow dictation instructions](https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation)

### Try one truck

Start a fresh Sharma Traders purchase. Speak, type, or choose a sample phrase. Subsequent entries use the current agreement. Each row except the last needs explicit confirmation.

| Update | What to check |
| --- | --- |
| “Bought ten tonnes of iron from Sharma Traders at forty rupees per kilogram.” | 10,000 kg agreed and ₹4,00,000 expected. |
| “Delivery received nine thousand eight hundred kilograms.” | Choose **Final delivery**. The 200 kg shortfall leaves ₹3,92,000 delivered. |
| “Deduct one hundred kilograms of impurity.” | 9,700 kg payable at ₹40 = ₹3,88,000. |
| “Paid two hundred thousand rupees.” | ₹2,00,000 paid and ₹1,88,000 remaining. |
| “What is my balance?” | Read-only answer. Open the record for the calculation and source phrases. |

Use **Language & help** for English, Hindi or Punjabi. **Local voice** uses Vosk in Docker for English and Hindi. Its compact models can miss names, compound numbers and mixed speech. **Device dictation** uses the browser's available recognizer or a keyboard such as Wispr Flow. Browser speech may use the internet. **Sample mode** offers repeatable Hinglish examples. **Live providers** uses Sarvam for audio and Claude Haiku for interpretation. All modes share the same review and ledger.

## Environment variables and API keys

Judges can run `docker compose up` without a `.env` file. The [environment template](.env.example) contains editable settings for optional features. Keep actual keys in the local environment.

| Feature | Variables | When needed |
| --- | --- | --- |
| Laptop Docker demo | `YARD_DEMO_PORT` | Change the default port of 4180. |
| Native demo | `HOST`, `PORT`, `DATABASE_PATH` | Override the listening address, port or SQLite path. |
| Cloud voice | `SARVAM_API_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Enable Sarvam transcription and Claude Haiku interpretation. |
| Private yard | `YARD_OWNER_PASSWORD`, `YARD_PORT`, `YARD_DATABASE_PATH`, `YARD_BACKUP_DIR` | Set an owner password and optionally change the storage paths or port. |
| Local speech | `YARD_SPEECH_URL` | Set automatically by Docker. Native mode can point to a local speech service. |
| Hosted demo | `SITE_DOMAIN` | Supply your public hostname. Hosted Compose sets `NODE_ENV` and `YARD_PUBLIC_DEMO` internally. |
| Optional video narration | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Generate the narrated video on the editing machine. A voice ID override is optional. |
| Mobile browser test | `BROWSER_CHANNEL` | Optionally select a different installed browser channel for Playwright. |

## Optional cloud voice

See the [public demo deployment guide](deploy/README.md) to put the judges’ version behind HTTPS on a server. The [video narration instructions](submission/ENTRY.md#elevenlabs-voiceover) cover the optional ElevenLabs export.

Set SARVAM_API_KEY and ANTHROPIC_API_KEY in a local copy of .env.example. Restart the native server or run `docker compose up -d` again to apply environment changes. Under **Language & help**, choose **Live providers**. Audio goes to Sarvam, then transcript and supplier names go to Anthropic. Fees, connectivity and account quotas apply. Speech requests stop at 29 seconds. The default model is claude-haiku-4-5. Cloud calls require working accounts. [Sarvam language support](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes) · [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Vosk model catalog and licenses](https://alphacephei.com/vosk/models)

## Run a private yard

Use Node.js 24+, npm and a machine under the owner's control. Run `npm ci` and `npm run build`. Copy .env.example to .env and set YARD_OWNER_PASSWORD to a unique random password of at least 20 characters. Start with `npm run start:private` and open **http://127.0.0.1:4174**. Sign in as **owner**. The private yard starts empty. Dictate or type a first purchase including the supplier name, material, quantity and rate. Only confirmation adds the supplier and agreement. The default private database is data/private-yard.sqlite. Keep the yard data, backups and .env accessible only to the owner and use device encryption.

For access from a phone, put a trusted HTTPS reverse proxy on the owner's private network in front of the loopback server. Preserve the original Host header for same-origin checks. Plain HTTP on a LAN IP does not provide a secure browser microphone context. The bundled Docker deployment is a laptop evaluator demo with fictional suppliers. Native private mode defaults to device dictation. To use bundled local speech there, run the speech image with a loopback-only published port and point the private server at it:

```sh
docker compose build speech
docker compose run -d --name private-yard-speech -p 127.0.0.1:4182:8080 speech
```

Set YARD_SPEECH_URL=http://127.0.0.1:4182 in .env and restart the private yard. [Caddy reverse proxy setup](https://caddyserver.com/docs/quick-starts/reverse-proxy)

Run `npm run backup` while the private yard is available. It creates an integrity-checked SQLite snapshot under data/backups (override with YARD_BACKUP_DIR). Store a protected copy on another device. To restore, stop the private server, copy a verified snapshot to a **new filename**, set YARD_DATABASE_PATH to that copy and restart. Verify a known agreement before resuming entries.

## Develop and verify

```sh
npm ci
npm run dev
```

The native seeded demo is at http://127.0.0.1:4173. For hot reload, keep its API running and launch `npm run client` in a second terminal. Open http://127.0.0.1:5173. To reset just the native demo, stop its server and run `npm run reset`. This erases that demo ledger. The Docker demo and private yard use separate stores.

```sh
npm test
npm run build
npx tsc --noEmit
npm run test:mobile
npm run test:voice       # requires the running Docker demo; sends a synthetic audio balance question
```

The mobile test uses installed Chrome and a temporary database. Tests cover purchase-to-balance arithmetic, clarification, partial deliveries, corrections, cancellation, stale reviews, retrying saves, restarts and private backup recovery. The Haiku contract test uses a stubbed service response. The demo video uses synthetic English audio through the browser recorder and real local recognizer. Human yard trials and credentialed multilingual cloud tests remain pending.

## Code map

- app/ and src/ contain the Next.js, Mantine and React interface. src/main.tsx handles the voice session. src/yard.css contains the color and type treatment.
- server/core.ts resolves drafts, confirmations, corrections and read-only balances.
- server/domain.ts contains the local parser and fixed-unit ledger calculations. Money uses paise and weights use grams.
- server/ai.ts contains the Sarvam and Claude Haiku adapters. speech/ contains the local recognizer.
- server/migrations/001_initial.sql contains the schema. prototype/ preserves the original handoff.
- submission/ contains the Round 2 materials and field test prompts.
