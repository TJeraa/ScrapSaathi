import { randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { openDb, seed, type Db } from "./db.ts";

const cookieName = "__Host-scrapsaathi";
const idleTimeout = 30 * 60 * 1000;
type Session = { db: Db; lastUsed: number; requests: number };

export class DemoSessions {
  private sessions = new Map<string, Session>();
  private timer = setInterval(() => this.expire(), 60_000).unref();

  private expire() {
    const cutoff = Date.now() - idleTimeout;
    for (const [id, session] of this.sessions) {
      if (session.requests === 0 && session.lastUsed <= cutoff) {
        session.db.close();
        this.sessions.delete(id);
      }
    }
  }

  async handle(req: IncomingMessage, res: ServerResponse, canStart: boolean, run: (db: Db) => Promise<unknown>) {
    this.expire();
    const cookie = (req.headers.cookie || "").split(";").map(c => c.trim()).find(c => c.startsWith(cookieName + "="));
    let session = cookie ? this.sessions.get(cookie.slice(cookieName.length + 1)) : undefined;
    if (!session) {
      if (!canStart) throw Object.assign(new Error("Your demo session ended. Reload to open a fresh sample yard."), { status: 410 });
      if (this.sessions.size >= 64) throw Object.assign(new Error("All demo yards are in use. Please try again later."), { status: 503 });
      const db = openDb(":memory:");
      try {
        db.exec("PRAGMA max_page_count=512");
        seed(db);
      } catch (error) { db.close(); throw error; }
      const id = randomBytes(32).toString("base64url");
      session = { db, lastUsed: Date.now(), requests: 0 };
      this.sessions.set(id, session);
      res.setHeader("Set-Cookie", cookieName + "=" + id + "; Path=/; Secure; HttpOnly; SameSite=Lax");
    }
    session.requests++;
    try { return await run(session.db); }
    finally { session.requests--; session.lastUsed = Date.now(); }
  }

  close() {
    clearInterval(this.timer);
    for (const session of this.sessions.values()) session.db.close();
    this.sessions.clear();
  }
}
