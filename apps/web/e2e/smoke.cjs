/**
 * Rauchtest der gebauten App (dist/index.html) im echten Browser.
 * Die Claude-Laufzeit (db, user, downloads) wird im Speicher nachgebaut.
 *
 *   npm run build && npm run e2e
 *
 * Screenshots landen in e2e/bilder/ (nicht eingecheckt).
 */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

const DIST = path.join(__dirname, "..", "dist", "index.html");
const BILDER = path.join(__dirname, "bilder");
const URL = "file://" + DIST;

/** Nachbau von window.claude mit einem Dokumentspeicher im Speicher. */
function fakeClaude() {
  const store = new Map(); // Pfad der Sammlung -> Map(id -> Daten)
  const zuhoerer = new Map(); // Pfad -> Set(callback)
  const liefern = (pfad) => {
    const docs = [...(store.get(pfad) ?? new Map()).entries()].map(([id, d]) => ({
      id,
      exists: true,
      data: () => Object.freeze(JSON.parse(JSON.stringify(d))),
      metadata: { fromCache: false, hasPendingWrites: false },
    }));
    for (const cb of zuhoerer.get(pfad) ?? []) cb({ docs, metadata: { fromCache: false, hasPendingWrites: false } });
  };
  const db = {
    collection(pfad) {
      if (pfad.split("/").length % 2 === 0) throw new TypeError("Sammlungspfad braucht ungerade Segmente: " + pfad);
      return {
        doc: (id) => ({
          async set(d) {
            if (!store.has(pfad)) store.set(pfad, new Map());
            store.get(pfad).set(id, JSON.parse(JSON.stringify(d)));
            setTimeout(() => liefern(pfad), 5);
          },
          async delete() {
            store.get(pfad)?.delete(id);
            setTimeout(() => liefern(pfad), 5);
          },
        }),
        onSnapshot(next) {
          if (!zuhoerer.has(pfad)) zuhoerer.set(pfad, new Set());
          zuhoerer.get(pfad).add(next);
          setTimeout(() => liefern(pfad), 20);
          return () => zuhoerer.get(pfad).delete(next);
        },
      };
    },
  };
  window.__store = store;
  window.__downloads = [];
  window.claude = {
    use: async (name) => {
      await new Promise((r) => setTimeout(r, 30));
      if (name === "db") return db;
      if (name === "user") return { id: async () => "nutzer-1" };
      if (name === "downloads")
        return {
          save: async (req) => {
            window.__downloads.push(req);
            return { status: "saved" };
          },
        };
      return null;
    },
  };
}

async function neueSeite(browser, { mitClaude, dunkel = false, breite = 390 }) {
  const kontext = await browser.newContext({
    viewport: { width: breite, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: dunkel ? "dark" : "light",
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
  });
  const seite = await kontext.newPage();
  await seite.clock.setFixedTime(new Date("2026-12-15T16:20:00+01:00")); // Dienstag
  await seite.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const fehler = [];
  seite.on("pageerror", (e) => fehler.push(String(e)));
  seite.on("console", (m) => m.type() === "error" && !/ERR_FAILED|fonts/.test(m.text()) && fehler.push(m.text()));
  if (mitClaude) await seite.addInitScript(fakeClaude);
  await seite.goto(URL);
  return { seite, kontext, fehler };
}

const text = (seite, sel) => seite.locator(sel).first().innerText();

async function keinSeitlichesScrollen(seite) {
  const breiter = await seite.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  assert.equal(breiter, false, "Seite scrollt seitlich");
}

(async () => {
  fs.mkdirSync(BILDER, { recursive: true });
  const browser = await chromium.launch();

  // 1. In Claude (nachgebauter Speicher), Handy, hell
  const { seite, fehler } = await neueSeite(browser, { mitClaude: true });
  await seite.getByText("Noch keine Notizen", { exact: true }).first().waitFor();
  assert.equal(await text(seite, "#offen-summe"), "0:00 h");
  assert.match(await text(seite, ".heute p"), /Heute, Di 15\.12\. · TD 07:15–15:30/);

  // Länger geblieben bis 16:10
  await seite.click("#schnell-ende");
  assert.equal(await seite.evaluate(() => document.activeElement?.id), "f-ende");
  await seite.fill("#f-ende", "16:10");
  await seite.getByRole("button", { name: "OP überzogen" }).click();
  assert.equal(await text(seite, ".vorschau-zahl"), "+0:40 h");
  await seite.screenshot({ path: path.join(BILDER, "editor.png") });
  await seite.getByRole("button", { name: "Speichern" }).click();
  await seite.locator(".blatt").waitFor({ state: "detached" });
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+0:40 h");

  // Gestern (Mo): Pause ausgefallen
  await seite.click("#neu");
  assert.equal(await seite.inputValue("#f-datum"), "2026-12-14");
  await seite.click("#f-pause-0-aus");
  assert.equal(await text(seite, ".vorschau-zahl"), "+0:30 h");
  assert.match(await text(seite, ".vorschau"), /Gesetzliche Pause unterschritten/);
  await seite.getByRole("button", { name: "Speichern" }).click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:10 h");
  assert.match(await text(seite, ".unter"), /2 Tage · davon 0:30 h ausgefallene Pause an 1 Tag/);

  // Mi 16.12.: langer Tag, zweite Pause ausgefallen + bis 17:20, über "Anderer Tag" und Datum ändern
  await seite.click("#neu");
  await seite.fill("#f-datum", "2026-12-16");
  assert.equal(await seite.locator(".pause").count(), 2);
  await seite.click("#f-pause-1-aus");
  await seite.fill("#f-ende", "17:20");
  assert.equal(await text(seite, ".vorschau-zahl"), "+0:35 h");
  await seite.getByRole("button", { name: "Speichern" }).click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:45 h");

  // Heute nochmal: öffnet die vorhandene Notiz
  await seite.click("#schnell-ende");
  assert.equal(await text(seite, "#editor-titel"), "Notiz bearbeiten");
  assert.equal(await seite.inputValue("#f-ende"), "16:10");
  await seite.keyboard.press("Escape");
  await seite.locator(".blatt").waitFor({ state: "detached" });

  // Abhaken und rückgängig
  await seite.locator(".zeile", { hasText: "Di 15.12." }).locator('input[type="checkbox"]').click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:05 h");
  await seite.getByRole("button", { name: "Rückgängig" }).click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:45 h");

  await keinSeitlichesScrollen(seite);
  await seite.screenshot({ path: path.join(BILDER, "handy-hell.png"), fullPage: true });

  // CSV
  await seite.click("#csv");
  const downloads = await seite.evaluate(() => window.__downloads);
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].filename, "ueberstunden-2026-12-15.csv");
  assert.match(downloads[0].data, /2026-12-16;TDL;\+0:35;35;15;/);

  // Speicherpfad: privat je Person
  const pfade = await seite.evaluate(() => [...window.__store.keys()]);
  assert.deepEqual(pfade, ["data/users/nutzer-1/lists/notizen"]);

  // Löschen mit Bestätigung und Rückgängig
  await seite.locator(".zeile-inhalt", { hasText: "Mo 14.12." }).click();
  await seite.getByRole("button", { name: "Löschen" }).click();
  await seite.getByRole("button", { name: "Wirklich löschen" }).click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:15 h");
  await seite.getByRole("button", { name: "Rückgängig" }).click();
  await seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+1:45 h");

  assert.deepEqual(fehler, [], "Konsolenfehler");

  // 2. Dunkel
  const dunkel = await neueSeite(browser, { mitClaude: true, dunkel: true });
  await dunkel.seite.getByText("Noch keine Notizen", { exact: true }).first().waitFor();
  await dunkel.seite.click("#schnell-pause");
  await dunkel.seite.screenshot({ path: path.join(BILDER, "handy-dunkel-editor.png") });
  await dunkel.seite.getByRole("button", { name: "Speichern" }).click();
  await dunkel.seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+0:30 h");
  await dunkel.seite.screenshot({ path: path.join(BILDER, "handy-dunkel.png") });
  assert.deepEqual(dunkel.fehler, [], "Konsolenfehler (dunkel)");

  // 3. Ohne Claude: nur im Browser, übersteht Neuladen
  const lokal = await neueSeite(browser, { mitClaude: false, breite: 1200 });
  await lokal.seite.getByText("Nur in diesem Browser gespeichert", { exact: false }).waitFor();
  await lokal.seite.click("#schnell-ende");
  await lokal.seite.fill("#f-ende", "15:45");
  await lokal.seite.getByRole("button", { name: "Speichern" }).click();
  await lokal.seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+0:15 h");
  await lokal.seite.reload();
  await lokal.seite.waitForFunction(() => document.querySelector("#offen-summe")?.textContent === "+0:15 h");
  await keinSeitlichesScrollen(lokal.seite);
  await lokal.seite.screenshot({ path: path.join(BILDER, "desktop.png") });
  assert.deepEqual(lokal.fehler, [], "Konsolenfehler (lokal)");

  await browser.close();
  console.log("Rauchtest bestanden. Screenshots in", BILDER);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
