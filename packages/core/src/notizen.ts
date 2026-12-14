import { dienstAm, type Dienstplan } from "./dienste";
import { berechneTag, type Abweichung, type Tagesergebnis } from "./tag";
import { wochentag } from "./zeit";

/**
 * Eine Notiz zu einem Tag, an dem etwas anders lief als geplant.
 * Sie wird später im Zeiterfassungssystem des Arbeitgebers nachgetragen.
 */
export interface Notiz extends Abweichung {
  readonly id: string;
  /** JJJJ-MM-TT, Tag des Dienstbeginns. */
  readonly datum: string;
  /** Kürzel des Dienstes, falls er vom Wochenplan abweicht (z. B. "ITW"). */
  readonly dienst?: string;
  /** Grund, z. B. "OP überzogen" oder "Notfall". */
  readonly grund?: string;
  /** JJJJ-MM-TT, an dem die Notiz im System nachgetragen wurde. Fehlt = noch offen. */
  readonly nachgetragenAm?: string;
}

export interface BerechneteNotiz {
  readonly notiz: Notiz;
  readonly ergebnis: Tagesergebnis;
  readonly offen: boolean;
}

export function berechneNotiz(notiz: Notiz, plan: Dienstplan): BerechneteNotiz {
  wochentag(notiz.datum); // prüft das Datum
  const dienst = dienstAm(plan, notiz.datum, notiz.dienst);
  return {
    notiz,
    ergebnis: berechneTag(dienst, notiz),
    offen: notiz.nachgetragenAm === undefined,
  };
}

export interface Summen {
  /** Überstunden in Minuten (Summe aller Tage, auch negative). */
  readonly ueberstunden: number;
  /** Minuten ausgefallener oder verkürzter Pausen. */
  readonly pauseAusgefallen: number;
  /** Anzahl Tage mit ausgefallener oder verkürzter Pause. */
  readonly tageMitPausenausfall: number;
  /** Anzahl Tage mit gesetzlichem Hinweis. */
  readonly tageMitHinweis: number;
  readonly anzahl: number;
}

export interface Zusammenfassung {
  readonly gesamt: Summen;
  /** Noch nicht im System nachgetragen. */
  readonly offen: Summen;
  readonly nachgetragen: Summen;
  /** Je Monat (JJJJ-MM), aufsteigend sortiert. */
  readonly monate: ReadonlyArray<{ readonly monat: string; readonly gesamt: Summen; readonly offen: Summen }>;
  /** Alle Notizen berechnet, nach Datum sortiert. */
  readonly tage: readonly BerechneteNotiz[];
}

function summieren(tage: readonly BerechneteNotiz[]): Summen {
  return {
    ueberstunden: tage.reduce((s, t) => s + t.ergebnis.ueberstunden, 0),
    pauseAusgefallen: tage.reduce((s, t) => s + t.ergebnis.pauseAusgefallen, 0),
    tageMitPausenausfall: tage.filter((t) => t.ergebnis.pauseAusgefallen > 0).length,
    tageMitHinweis: tage.filter((t) => t.ergebnis.hinweise.length > 0).length,
    anzahl: tage.length,
  };
}

/** Optional auf einen Zeitraum [von, bis] (jeweils JJJJ-MM-TT, inklusive) beschränkt. */
export function zusammenfassen(
  notizen: readonly Notiz[],
  plan: Dienstplan,
  zeitraum: { readonly von?: string; readonly bis?: string } = {},
): Zusammenfassung {
  const tage = notizen
    .filter((n) => (zeitraum.von === undefined || n.datum >= zeitraum.von) && (zeitraum.bis === undefined || n.datum <= zeitraum.bis))
    .map((n) => berechneNotiz(n, plan))
    .sort((a, b) => a.notiz.datum.localeCompare(b.notiz.datum));

  const monate = [...new Set(tage.map((t) => t.notiz.datum.slice(0, 7)))].sort().map((monat) => {
    const imMonat = tage.filter((t) => t.notiz.datum.startsWith(monat));
    return { monat, gesamt: summieren(imMonat), offen: summieren(imMonat.filter((t) => t.offen)) };
  });

  return {
    gesamt: summieren(tage),
    offen: summieren(tage.filter((t) => t.offen)),
    nachgetragen: summieren(tage.filter((t) => !t.offen)),
    monate,
    tage,
  };
}
