import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { chromium } from "playwright-core";

// Run against a private database and ephemeral port, including after restart.
const temp = await mkdtemp(join(tmpdir(), "scrapsaathi-mobile-"));
let port = 0,
  server,
  browser;
async function start() {
  server = spawn(process.execPath, ["server/server.ts"], {
    env: {
      ...process.env,
      DATABASE_PATH: join(temp, "ledger.sqlite"),
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
  });
  const [line] = await once(server.stdout, "data");
  port = Number(String(line).match(/:(\d+)/)[1]);
}
async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
}
async function launch() {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(8000);
  return page;
}
const phrases = [
  "Sharma ji se 10 tonne loha khareeda hai, 40 rupaye kilo ke hisaab se.",
  "Sharma ji ki gaadi aa gayi, net weight 9,800 kilo hai.",
  "Isme 100 kilo impurity ki katauti laga do.",
  "Sharma ji ko 2 lakh de diye.",
  "Sharma ji ka kitna paisa baaki hai?",
];
try {
  await start();
  let page = await launch();
  const url = "http://127.0.0.1:" + port;
  await page.goto(new URL("../prototype/index.html", import.meta.url).href);
  await page.getByRole("heading", { name: "Your yard" }).waitFor();
  await page.goto(url);
  await page.getByRole("heading", { name: "Your yard" }).waitFor();
  const speak = page.locator(".bottom-nav").getByRole("button", { name: "Speak" });
  const mic = await speak.locator("svg").boundingBox();
  assert(mic && Math.abs(mic.x + mic.width / 2 - page.viewportSize().width / 2) <= 1,
    "Speak icon should be centered on mobile");
  await speak.click();
  for (const [i, phrase] of phrases.entries()) {
    await page.getByLabel("Type an update").fill(phrase);
    await page.locator(".compose button").click();
    if (i === 0) {
      await page.getByRole("button", { name: "Correct values" }).click();
      await page.getByLabel("Agreed (kg)").fill("10000");
      await page.getByRole("button", { name: "Update review" }).click();
    }
    if (i === 1)
      await page.getByRole("button", { name: /Final delivery/ }).click();
    await page
      .locator(i === 4 ? ".answer-card" : ".review-card .impact")
      .getByText(
        ["₹4,00,000", "₹3,92,000", "₹3,88,000", "₹1,88,000", "₹1,88,000"][i],
        { exact: true },
      )
      .first()
      .waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Mobile content overflows",
    );
    if (i < 4) {
      await page.getByRole("button", { name: "Save confirmed record" }).click();
      await page.locator(".saved-card").waitFor();
    }
  }
  await browser.close();
  await stop();
  await start();
  page = await launch();
  await page.goto(url);
  await page.getByRole("button", { name: "View record" }).click();
  await page.locator(".math .total").getByText("₹1,88,000").waitFor();
  assert.equal(await page.locator(".timeline-item").count(), 4);
  await page
    .locator(".timeline-item details")
    .first()
    .getByText("Original words")
    .click();
  await page.getByText("“" + phrases[3] + "”", { exact: true }).waitFor();
  console.log(
    "360px Chrome walkthrough passed, including browser/server restart and source audit.",
  );
} finally {
  await browser?.close();
  await stop();
  await rm(temp, { recursive: true, force: true });
}
