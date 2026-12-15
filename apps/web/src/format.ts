import {
  formatSaldo,
  POSITIONSNAME,
  wochentag,
  type Dienstvorlage,
  type Position,
  type Tagesergebnis,
} from "@singularity/core";
import type { GespeicherteNotiz } from "./speicher";

const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONATE = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];

/** Heutiges Datum in Ortszeit als JJJJ-MM-TT. */
export function heute(jetzt = new Date()): string {
  const zwei = (n: number) => String(n).padStart(2, "0");
  return `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}`;
}

/** "2026-12-14" → "Mo 14.12." */
export function datumKurz(datum: string): string {
  return `${TAGE[wochentag(datum) - 1]} ${datum.slice(8, 10)}.${datum.slice(5, 7)}.`;
}

/** "2026-12-14" → "Mo 14.12.2026" */
export function datumLang(datum: string): string {
  return `${datumKurz(datum)}${datum.slice(0, 4)}`;
}

/** "2026-12" → "Dezember 2026" */
export function monatsname(monat: string): string {
  return `${MONATE[Number(monat.slice(5, 7)) - 1]} ${monat.slice(0, 4)}`;
}

/** Minuten → "HH:MM" der Uhr, ohne Tagesangabe. */
export function uhr(minuten: number): string {
  const m = ((minuten % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Zeitraum lesbar, mit Hinweis auf den Folgetag. */
export function zeitraum(von: number, bis: number): string {
  const text = `${uhr(von)}–${uhr(bis)}`;
  if (von >= 1440) return `${text} am Folgetag`;
  if (bis > 1440) return `${text} (Folgetag)`;
  return text;
}

export function saldo(minuten: number): string {
  return formatSaldo(minuten);
}

export function positionText(p: Position): string {
  return `${POSITIONSNAME[p.art]} ${zeitraum(p.von, p.bis)}`;
}

/** "07:15–15:30" oder für FREI "frei". */
export function dienstzeit(d: Dienstvorlage): string {
  const erstes = d.segmente[0];
  const letztes = d.segmente.at(-1);
  return erstes && letztes ? zeitraum(erstes.von, letztes.bis) : "frei";
}

export interface Zeile {
  readonly notiz: GespeicherteNotiz;
  readonly ergebnis: Tagesergebnis;
}

/** Text zum Übertragen ins Zeiterfassungssystem. */
export function textFuerSystem(zeilen: readonly Zeile[]): string {
  return zeilen
    .map(({ notiz, ergebnis }) => {
      const kopf = `${datumLang(notiz.datum)} (${ergebnis.dienst.kuerzel}): ${saldo(ergebnis.ueberstunden)} h`;
      const positionen = ergebnis.positionen.map((p) => `  ${positionText(p)}: ${saldo(p.minuten)}`);
      const grund = notiz.grund ? [`  Grund: ${notiz.grund}`] : [];
      return [kopf, ...positionen, ...grund].join("\n");
    })
    .join("\n\n");
}

function csvFeld(wert: string): string {
  return /[;"\n]/.test(wert) ? `"${wert.replace(/"/g, '""')}"` : wert;
}

/** CSV mit Semikolon (öffnet sich in deutschem Excel direkt richtig). */
export function csv(zeilen: readonly Zeile[]): string {
  const kopf = ["Datum", "Dienst", "Überstunden (h:mm)", "Überstunden (min)", "Pause ausgefallen (min)", "Positionen", "Hinweise", "Grund", "Nachgetragen am"];
  const reihen = zeilen.map(({ notiz, ergebnis }) => [
    notiz.datum,
    ergebnis.dienst.kuerzel,
    saldo(ergebnis.ueberstunden),
    String(ergebnis.ueberstunden),
    String(ergebnis.pauseAusgefallen),
    ergebnis.positionen.map((p) => `${positionText(p)}: ${saldo(p.minuten)}`).join(" | "),
    ergebnis.hinweise.map((h) => h.text).join(" | "),
    notiz.grund ?? "",
    notiz.nachgetragenAm ?? "",
  ]);
  return "﻿" + [kopf, ...reihen].map((r) => r.map(csvFeld).join(";")).join("\r\n") + "\r\n";
}
