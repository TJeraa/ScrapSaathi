import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { resolve, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb, seed, state, loadEnv, type Db } from "./db.ts";
import { DemoSessions } from "./demo-sessions.ts";
import {
  interpret,
  updateDraft,
  cancelDraft,
  saveDraft,
  query,
  draftView,
  revise,
} from "./core.ts";
import { transcribe } from "./ai.ts";
import { createHash, timingSafeEqual } from "node:crypto";
loadEnv();
const publicDemo = process.env.YARD_PUBLIC_DEMO === "1";
if (publicDemo && (process.argv.includes("--private") || process.env.YARD_OWNER_PASSWORD || process.env.SARVAM_API_KEY || process.env.ANTHROPIC_API_KEY))
  throw new Error("Start the public demo in its own environment with local speech and fictional data.");
const privateYard = !publicDemo && (process.argv.includes("--private") || process.env.NODE_ENV === "production");
const password = process.env.YARD_OWNER_PASSWORD || "";
if (privateYard && password.length < 20) throw new Error("Set a unique YARD_OWNER_PASSWORD of 20 or more characters in .env before opening the private yard.");
const digest = (value: string) => createHash("sha256").update(value).digest();
const ownerCredential = digest("Basic " + Buffer.from("owner:" + password).toString("base64"));
const ledger = publicDemo ? null : openDb(privateYard ? resolve(process.env.YARD_DATABASE_PATH || "data/private-yard.sqlite") : undefined, privateYard);
const sessions = publicDemo ? new DemoSessions() : null;
if (ledger && !privateYard) seed(ledger);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "out");
const port = Number(privateYard ? process.env.YARD_PORT || 4174 : process.env.PORT || 4173);
const host = privateYard ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
function send(res: ServerResponse, status: number, data: any) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}
async function body(req: IncomingMessage, limit = 1024 * 1024) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("The request is too large.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function api(db: Db, req: IncomingMessage, res: ServerResponse, path: string) {
  const method = req.method || "GET";
  if (method === "GET" && path === "/api/state")
    return send(res, 200, { ...state(db), privateYard, publicDemo });
  if (method === "POST" && path === "/api/device-transcribe") {
    const service = process.env.YARD_SPEECH_URL;
    const lang = req.headers["x-yard-language"];
    if (!service || (lang !== "hi" && lang !== "en")) return send(res,400,{error:"Local speech supports English and Hindi in Docker."});
    const audio = await body(req, 8 * 1024 * 1024);
    try {
      const r = await fetch(new URL("/" + lang, service), {
        method:"POST", body:new Uint8Array(audio), signal:AbortSignal.timeout(30000),
        headers:{"Content-Type":"application/octet-stream"}
      });
      return send(res,r.status,await r.json());
    } catch { return send(res,503,{error:"Local speech is unavailable. Dictate into the update field or type your update."}); }
  }
  if (method === "POST" && path === "/api/transcribe") {
    const bytes = await body(req, 8 * 1024 * 1024);
    const transcript = await transcribe(
      bytes,
      String(req.headers["content-type"] || "audio/webm"),
    );
    return send(res, 200, { transcript });
  }
  const data =
    method === "POST" || method === "PATCH"
      ? JSON.parse((await body(req, 48 * 1024)).toString("utf8") || "{}")
      : {};
  if (!data || Array.isArray(data) || typeof data !== "object") return send(res, 400, {error: "Expected an update."});
  if (data.transcript !== undefined && (typeof data.transcript !== "string" || data.transcript.length > 6000))
    return send(res, 400, {error: "Keep each update under 6,000 characters."});
  if (data.mode && !["sample","device","live"].includes(data.mode)) return send(res,400,{error:"Unknown voice mode."});
  if (privateYard && (path === "/api/interpret" || path.endsWith("/reply")) && !["device","live"].includes(data.mode))
    return send(res,400,{error:"Choose device dictation or live voice for your private yard."});
  if (method === "POST" && path === "/api/interpret")
    return send(
      res,
      200,
      await interpret(
        db,
        String(data.transcript || ""),
        String(data.mode || "sample"),
        data.contextId,
        data.targetEventId,
      ),
    );
  if (method === "POST" && path === "/api/query")
    return send(res, 200, query(db, String(data.supplier_id || "")));
  const m = path.match(/^\/api\/drafts\/([^/]+)(?:\/(save|cancel|reply))?$/);
  if (m) {
    if (method==="POST" && m[2]==="reply")
      return send(res,200,{kind:"draft",draft:await revise(db,m[1],String(data.transcript||""),data.mode||"sample")});
    if (method === "GET" && !m[2])
      return send(res, 200, { draft: draftView(db, m[1]) });
    if (method === "PATCH" && !m[2])
      return send(res, 200, { draft: updateDraft(db, m[1], data) });
    if (method === "POST" && m[2] === "save")
      return send(res, 200, saveDraft(db, m[1], data.reviewKey || ""));
    if (method === "POST" && m[2] === "cancel")
      return send(res, 200, cancelDraft(db, m[1]));
  }
  return send(res, 404, { error: "API route not found." });
}
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};
const server = createServer(async (req, res) => {
  try {
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","same-origin");
    res.setHeader("X-Frame-Options","DENY");
    res.setHeader("Cache-Control","no-store");
    const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    const path = url.pathname;
    if (req.method === "GET" && path === "/healthz") {
      ledger?.prepare("SELECT 1").get();
      return send(res, existsSync(resolve(dist,"index.html")) ? 200 : 503, { ready: existsSync(resolve(dist,"index.html")) });
    }
    if (privateYard && !timingSafeEqual(ownerCredential, digest(req.headers.authorization || ""))) {
      res.setHeader("WWW-Authenticate",'Basic realm="ScrapSaathi private yard", charset="UTF-8"');
      return send(res,401,{error:"Sign in as the yard owner."});
    }
    const origin = req.headers.origin;
    const devProxy = !privateYard && host === "127.0.0.1" &&
      (origin === "http://127.0.0.1:5173" || origin === "http://localhost:5173");
    if (path.startsWith("/api/") && req.method !== "GET" && (
      req.headers["sec-fetch-site"] === "cross-site" ||
      (origin && !devProxy && !["https://"+req.headers.host,"http://"+req.headers.host].includes(origin))
    )) return send(res,403,{error:"Open this yard to make changes."});
    if (path.startsWith("/api/")) {
      if (sessions) return await sessions.handle(req, res, path === "/api/state" && req.method === "GET", db => api(db, req, res, path));
      return await api(ledger!, req, res, path);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res,405,{error:"Method not allowed."});
    const candidate = resolve(dist, "." + decodeURIComponent(path));
    const inside =
      candidate === dist ||
      candidate.startsWith(dist + "\\") ||
      candidate.startsWith(dist + "/");
    const file =
      inside && existsSync(candidate) && statSync(candidate).isFile()
        ? candidate
        : path === "/" ? resolve(dist, "index.html")
        : inside && existsSync(candidate + ".html") ? candidate + ".html" : null;
    if (!file) return send(res,404,{error:"Page not found."});
    if (!existsSync(file)) {
      res.writeHead(503, { "Content-Type": "text/plain" });
      return res.end("Build the app first: npm run build");
    }
    const bytes = readFileSync(file);
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": path.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-store",
    });
    res.end(bytes);
  } catch (e: any) {
    if (res.headersSent) res.destroy(e);
    else
      send(res, e?.status === 410 || e?.status === 503 ? e.status : e?.code === "STALE_REVIEW" ? 409 : e?.code === "ERR_SQLITE_ERROR" ? 500 : 400, {
        error: e?.code === "ERR_SQLITE_ERROR" ? "The ledger is unavailable. Retry before entering this update again." : e?.message || "Something went wrong. Try again.",
      });
  }
});
server.listen(port, host, () => {
  const address = server.address();
  if (address && typeof address === "object")
    console.log(`ScrapSaathi http://127.0.0.1:${address.port}`);
});
for (const signal of ["SIGINT","SIGTERM"]) process.once(signal, () => server.close(() => { ledger?.close(); sessions?.close(); }));
