import { dienstvorlage, type Dienstplan } from "./dienste";

/**
 * Voreinstellung nach dem Dienstplan der Nutzerin bzw. des Nutzers
 * (Stand 14.12.2026). Alle Werte sind später in den Einstellungen änderbar.
 */

/** Tagdienst Mo, Di, Do, Fr: 7:45 h Normalarbeitszeit. */
export const TD = dienstvorlage("TD", "Tagdienst", [
  ["ARBEIT", "07:15", "12:00"],
  ["PAUSE", "12:00", "12:30"],
  ["ARBEIT", "12:30", "15:30"],
]);

/** Langer Tagdienst am Mittwoch: 9:00 h Normalarbeitszeit, zwei Pausen. */
export const TD_LANG = dienstvorlage("TDL", "Tagdienst lang", [
  ["ARBEIT", "07:15", "12:00"],
  ["PAUSE", "12:00", "12:30"],
  ["ARBEIT", "12:30", "16:00"],
  ["PAUSE", "16:00", "16:15"],
  ["ARBEIT", "16:15", "17:00"],
]);

/** ITW-Dienst: 8:00 h Normalarbeitszeit, danach Bereitschaft bis 07:00 am Folgetag. */
export const ITW = dienstvorlage("ITW", "ITW", [
  ["ARBEIT", "07:00", "12:00"],
  ["PAUSE", "12:00", "12:30"],
  ["ARBEIT", "12:30", "15:30"],
  ["BEREITSCHAFT", "15:30", "07:00+1"],
]);

export const STANDARD_DIENSTPLAN: Dienstplan = {
  vorlagen: [TD, TD_LANG, ITW],
  wochenplan: { 1: "TD", 2: "TD", 3: "TDL", 4: "TD", 5: "TD", 6: null, 7: null },
};
