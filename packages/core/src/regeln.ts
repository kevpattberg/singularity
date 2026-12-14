import { dauer, type Segment } from "./dienste";
import { formatDauer } from "./zeit";

/**
 * Gesetzliche Prüfungen nach dem Arbeitszeitgesetz, bezogen auf die
 * Normalarbeitszeit eines Dienstes.
 *
 * Vereinfachung: Bereitschaftsdienst zählt rechtlich zwar zur Arbeitszeit,
 * wird hier aber nicht mitgerechnet. Die Pausenpflicht wird je Arbeitsphase
 * zwischen Bereitschaften geprüft. Für Dienste mit Bereitschaft gelten in der
 * Regel tarifliche Sonderregeln (§ 7 ArbZG).
 */

export type HinweisArt = "PAUSE_UNTER_GESETZ" | "MEHR_ALS_6H_OHNE_PAUSE" | "UEBER_10H";

export interface Hinweis {
  readonly art: HinweisArt;
  readonly text: string;
}

/** Ab dieser Länge zählt eine Pause als Ruhepause (§ 4 S. 2 ArbZG). */
export const MIN_RUHEPAUSE = 15;

/** Pflichtpause in Minuten für eine Arbeitszeit (§ 4 S. 1 ArbZG). */
export function pflichtpause(arbeit: number): number {
  if (arbeit > 9 * 60) return 45;
  if (arbeit > 6 * 60) return 30;
  return 0;
}

/** Fasst direkt aneinander grenzende Abschnitte gleicher Art zusammen. */
export function zusammenfassenSegmente(segmente: readonly Segment[]): Segment[] {
  const ergebnis: Segment[] = [];
  for (const s of segmente) {
    const letztes = ergebnis.at(-1);
    if (letztes && letztes.art === s.art && letztes.bis === s.von) {
      ergebnis[ergebnis.length - 1] = { art: s.art, von: letztes.von, bis: s.bis };
    } else {
      ergebnis.push(s);
    }
  }
  return ergebnis;
}

/** Minuten Pause, die als Ruhepause zählen (Blöcke ab 15 min). */
export function anrechenbarePause(segmente: readonly Segment[]): number {
  return zusammenfassenSegmente(segmente)
    .filter((s) => s.art === "PAUSE" && s.bis - s.von >= MIN_RUHEPAUSE)
    .reduce((summe, s) => summe + (s.bis - s.von), 0);
}

/**
 * Längste Arbeitsstrecke ohne Ruhepause. Pausen unter 15 min unterbrechen
 * die Strecke nicht, Bereitschaft schon.
 */
export function laengsteArbeitAmStueck(segmente: readonly Segment[]): number {
  let laengste = 0;
  let aktuell = 0;
  for (const s of zusammenfassenSegmente(segmente)) {
    const laenge = s.bis - s.von;
    if (s.art === "ARBEIT") {
      aktuell += laenge;
      laengste = Math.max(laengste, aktuell);
    } else if (s.art === "BEREITSCHAFT" || laenge >= MIN_RUHEPAUSE) {
      aktuell = 0;
    }
  }
  return laengste;
}

/**
 * Teilt einen Dienst an Bereitschaftszeiten in Arbeitsphasen. Bei ITW ist
 * die Arbeit am nächsten Morgen nach der Bereitschaft eine eigene Phase.
 */
export function arbeitsphasen(segmente: readonly Segment[]): Segment[][] {
  const phasen: Segment[][] = [[]];
  for (const s of segmente) {
    if (s.art === "BEREITSCHAFT") {
      phasen.push([]);
    } else {
      phasen.at(-1)!.push(s);
    }
  }
  return phasen.filter((p) => dauer(p, "ARBEIT") > 0);
}

export function pruefeRegeln(segmente: readonly Segment[]): Hinweis[] {
  const hinweise: Hinweis[] = [];
  const arbeit = dauer(segmente, "ARBEIT");

  for (const phase of arbeitsphasen(segmente)) {
    const arbeitPhase = dauer(phase, "ARBEIT");
    const pflicht = pflichtpause(arbeitPhase);
    const pause = anrechenbarePause(phase);
    if (pause < pflicht) {
      hinweise.push({
        art: "PAUSE_UNTER_GESETZ",
        text: `Gesetzliche Pause unterschritten: ${pflicht} min nötig bei ${formatDauer(arbeitPhase)} h Arbeit, ${pause} min genommen (§ 4 ArbZG).`,
      });
    }
  }

  const amStueck = laengsteArbeitAmStueck(segmente);
  if (amStueck > 6 * 60) {
    hinweise.push({
      art: "MEHR_ALS_6H_OHNE_PAUSE",
      text: `${formatDauer(amStueck)} h am Stück ohne Ruhepause gearbeitet, erlaubt sind 6 h (§ 4 ArbZG).`,
    });
  }

  if (arbeit > 10 * 60) {
    hinweise.push({
      art: "UEBER_10H",
      text: `${formatDauer(arbeit)} h Normalarbeitszeit, erlaubt sind höchstens 10 h (§ 3 ArbZG).`,
    });
  }

  return hinweise;
}
