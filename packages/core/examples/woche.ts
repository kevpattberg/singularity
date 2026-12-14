/**
 * Beispielwoche mit dem Dienstplan aus dem Screenshot.
 * Aufruf: npm run demo
 */
import {
  beschreibePosition,
  formatDauer,
  formatSaldo,
  formatUhrzeit,
  STANDARD_DIENSTPLAN,
  zusammenfassen,
  type Notiz,
} from "../src";

const notizen: Notiz[] = [
  { id: "1", datum: "2026-12-14", ende: "16:10", grund: "OP überzogen" },
  { id: "2", datum: "2026-12-15", pausen: [0], grund: "Notfall in der Mittagszeit", nachgetragenAm: "2026-12-16" },
  { id: "3", datum: "2026-12-16", pausen: [null, 0], ende: "17:20", grund: "Übergabe" },
  { id: "4", datum: "2026-12-17", dienst: "ITW", ende: "08:30", grund: "Einsatz kurz vor Dienstende" },
];

const WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const z = zusammenfassen(notizen, STANDARD_DIENSTPLAN);

for (const { notiz, ergebnis: e, offen } of z.tage) {
  const tag = WOCHENTAG[new Date(`${notiz.datum}T12:00:00Z`).getUTCDay()];
  const plan =
    e.plan.beginn === null || e.plan.ende === null
      ? "frei"
      : `${formatUhrzeit(e.plan.beginn)}–${formatUhrzeit(e.plan.ende)}`;
  console.log(
    `\n${tag} ${notiz.datum}  ${e.dienst.kuerzel} ${plan}  →  ${formatSaldo(e.ueberstunden)}  ${offen ? "[offen]" : `[nachgetragen ${notiz.nachgetragenAm}]`}`,
  );
  if (notiz.grund) console.log(`  Grund: ${notiz.grund}`);
  for (const p of e.positionen) console.log(`  • ${beschreibePosition(p)}`);
  for (const h of e.hinweise) console.log(`  ⚠ ${h.text}`);
}

console.log("\n────────────────────────────────────────");
console.log(`Überstunden gesamt:        ${formatSaldo(z.gesamt.ueberstunden)} h`);
console.log(`  davon noch nachzutragen: ${formatSaldo(z.offen.ueberstunden)} h (${z.offen.anzahl} Tage)`);
console.log(`Ausgefallene Pausen:       ${formatDauer(z.gesamt.pauseAusgefallen)} h an ${z.gesamt.tageMitPausenausfall} Tagen`);
console.log(`Tage mit Hinweis (ArbZG):  ${z.gesamt.tageMitHinweis}`);
