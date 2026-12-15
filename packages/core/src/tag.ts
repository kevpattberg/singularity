import { dauer, type Dienstvorlage, type Segment, type SegmentArt } from "./dienste";
import { pruefeRegeln, zusammenfassenSegmente, type Hinweis } from "./regeln";
import {
  aufloesenEnde,
  aufloesenImBereich,
  formatSaldo,
  formatUhrzeit,
  parseUhrzeit,
  type Minuten,
} from "./zeit";

/**
 * Was an einem Tag anders war als geplant. Alles ist optional: Was fehlt,
 * gilt als wie geplant.
 */
export interface Abweichung {
  /** Tatsächlicher Beginn, z. B. "06:50". */
  readonly beginn?: string;
  /** Tatsächliches Ende, z. B. "16:10" oder "08:30+1". */
  readonly ende?: string;
  /**
   * Tatsächlich genommene Minuten je geplanter Pause, in der Reihenfolge des
   * Dienstes. 0 = Pause ausgefallen, null = wie geplant.
   * Beispiel Tagdienst lang: [null, 0] = erste Pause normal, zweite ausgefallen.
   */
  readonly pausen?: ReadonlyArray<number | null>;
  /** Zusätzliche, ungeplante Pausen, z. B. an einem freien Tag mit Einspringen. */
  readonly weiterePausen?: ReadonlyArray<{ readonly beginn: string; readonly minuten: number }>;
}

export type PositionArt =
  | "FRUEHER_BEGINN"
  | "SPAETERER_BEGINN"
  | "SPAETERES_ENDE"
  | "FRUEHERES_ENDE"
  | "PAUSE_AUSGEFALLEN"
  | "PAUSE_VERKUERZT"
  | "ZUSAETZLICHE_PAUSE"
  | "DIENST_AN_FREIEM_TAG";

/**
 * Eine einzelne Abweichung, so wie sie im Zeiterfassungssystem nachgetragen
 * wird: Zeitraum und Wirkung auf die Arbeitszeit in Minuten (+ mehr, − weniger).
 * Die Summe aller Positionen ergibt die Überstunden des Tages.
 */
export interface Position {
  readonly art: PositionArt;
  readonly von: Minuten;
  readonly bis: Minuten;
  readonly minuten: number;
}

export interface Zeiten {
  readonly beginn: Minuten | null;
  readonly ende: Minuten | null;
  readonly arbeit: number;
  readonly pause: number;
  readonly bereitschaft: number;
  readonly segmente: readonly Segment[];
}

export interface Tagesergebnis {
  readonly dienst: Dienstvorlage;
  readonly plan: Zeiten;
  readonly ist: Zeiten;
  /** Ist − Plan der Normalarbeitszeit in Minuten. Negativ = weniger gearbeitet. */
  readonly ueberstunden: number;
  /** Minuten geplanter Pause, in denen gearbeitet wurde. */
  readonly pauseAusgefallen: number;
  readonly positionen: readonly Position[];
  readonly hinweise: readonly Hinweis[];
}

/** Minuten einer Art innerhalb von [von, bis). */
function anteil(segmente: readonly Segment[], art: SegmentArt, von: Minuten, bis: Minuten): number {
  let summe = 0;
  for (const s of segmente) {
    if (s.art !== art) continue;
    const a = Math.max(s.von, von);
    const b = Math.min(s.bis, bis);
    if (b > a) summe += b - a;
  }
  return summe;
}

/** Schneidet Abschnitte auf [von, bis) zu. */
function zuschneiden(segmente: readonly Segment[], von: Minuten, bis: Minuten): Segment[] {
  const ergebnis: Segment[] = [];
  for (const s of segmente) {
    const a = Math.max(s.von, von);
    const b = Math.min(s.bis, bis);
    if (b > a) ergebnis.push({ art: s.art, von: a, bis: b });
  }
  return ergebnis;
}

/** Macht aus Arbeit innerhalb von [von, bis) eine Pause. Andere Arten bleiben. */
function pauseEinfuegen(segmente: readonly Segment[], von: Minuten, bis: Minuten): Segment[] {
  const ergebnis: Segment[] = [];
  for (const s of segmente) {
    if (s.art !== "ARBEIT" || s.bis <= von || s.von >= bis) {
      ergebnis.push(s);
      continue;
    }
    if (s.von < von) ergebnis.push({ art: "ARBEIT", von: s.von, bis: von });
    ergebnis.push({ art: "PAUSE", von: Math.max(s.von, von), bis: Math.min(s.bis, bis) });
    if (s.bis > bis) ergebnis.push({ art: "ARBEIT", von: bis, bis: s.bis });
  }
  return ergebnis;
}

function zeiten(segmente: readonly Segment[]): Zeiten {
  return {
    beginn: segmente[0]?.von ?? null,
    ende: segmente.at(-1)?.bis ?? null,
    arbeit: dauer(segmente, "ARBEIT"),
    pause: dauer(segmente, "PAUSE"),
    bereitschaft: dauer(segmente, "BEREITSCHAFT"),
    segmente,
  };
}

/** Wendet die tatsächlich genommenen Pausen an: Nicht genommene Pausenzeit wird Arbeit. */
function pausenAnwenden(
  dienst: Dienstvorlage,
  pausen: ReadonlyArray<number | null> | undefined,
): Segment[] {
  const geplant = dienst.segmente.filter((s) => s.art === "PAUSE");
  if (pausen && pausen.length > geplant.length) {
    throw new Error(
      `Dienst ${dienst.kuerzel} hat ${geplant.length} geplante Pause(n), angegeben sind ${pausen.length}.`,
    );
  }
  let index = 0;
  const ergebnis: Segment[] = [];
  for (const s of dienst.segmente) {
    if (s.art !== "PAUSE") {
      ergebnis.push(s);
      continue;
    }
    const laenge = s.bis - s.von;
    const genommen = pausen?.[index] ?? laenge;
    index += 1;
    if (!Number.isInteger(genommen) || genommen < 0 || genommen > laenge) {
      throw new Error(
        `Pause ${formatUhrzeit(s.von)}–${formatUhrzeit(s.bis)}: genommen muss zwischen 0 und ${laenge} min liegen (angegeben: ${genommen}).`,
      );
    }
    if (genommen > 0) ergebnis.push({ art: "PAUSE", von: s.von, bis: s.von + genommen });
    if (genommen < laenge) ergebnis.push({ art: "ARBEIT", von: s.von + genommen, bis: s.bis });
  }
  return ergebnis;
}

/**
 * Berechnet einen Tag: Normalarbeitszeit laut Plan und tatsächlich,
 * Überstunden, ausgefallene Pausen, Nachtrag-Positionen und gesetzliche Hinweise.
 */
export function berechneTag(dienst: Dienstvorlage, abweichung: Abweichung = {}): Tagesergebnis {
  const planSegmente = dienst.segmente;
  const plan = zeiten(planSegmente);
  const planBeginn = plan.beginn;
  const planEnde = plan.ende;

  const istBeginn = abweichung.beginn !== undefined ? parseUhrzeit(abweichung.beginn) : planBeginn;
  if (istBeginn === null) {
    // Dienstfreier Tag ohne eigene Zeiten: nichts zu rechnen.
    if (abweichung.ende !== undefined || abweichung.weiterePausen?.length) {
      throw new Error("An einem dienstfreien Tag braucht es Beginn und Ende.");
    }
    return {
      dienst,
      plan,
      ist: zeiten([]),
      ueberstunden: 0,
      pauseAusgefallen: 0,
      positionen: [],
      hinweise: [],
    };
  }
  const istEnde =
    abweichung.ende !== undefined
      ? aufloesenEnde(abweichung.ende, istBeginn, planEnde ?? undefined)
      : planEnde;
  if (istEnde === null) {
    throw new Error("An einem dienstfreien Tag braucht es Beginn und Ende.");
  }
  if (istEnde <= istBeginn) {
    throw new Error(
      `Ende ${formatUhrzeit(istEnde)} liegt nicht nach dem Beginn ${formatUhrzeit(istBeginn)}.`,
    );
  }

  // 1. Geplante Abschnitte mit tatsächlich genommenen Pausen, zugeschnitten
  //    auf die tatsächliche Dienstzeit. Zeit vor dem geplanten Beginn und nach
  //    dem geplanten Ende ist Arbeit.
  let ist: Segment[];
  if (planBeginn === null || planEnde === null) {
    ist = [{ art: "ARBEIT", von: istBeginn, bis: istEnde }];
  } else {
    ist = zuschneiden(pausenAnwenden(dienst, abweichung.pausen), istBeginn, istEnde);
    if (istBeginn < planBeginn) {
      ist.unshift({ art: "ARBEIT", von: istBeginn, bis: Math.min(planBeginn, istEnde) });
    }
    if (istEnde > planEnde) {
      ist.push({ art: "ARBEIT", von: Math.max(planEnde, istBeginn), bis: istEnde });
    }
  }

  // 2. Zusätzliche Pausen einfügen.
  const weiterePausen: Array<{ von: Minuten; bis: Minuten }> = [];
  for (const wp of abweichung.weiterePausen ?? []) {
    if (!Number.isInteger(wp.minuten) || wp.minuten <= 0) {
      throw new Error(`Zusätzliche Pause ab ${wp.beginn}: Dauer muss eine positive Minutenzahl sein.`);
    }
    const von = aufloesenImBereich(wp.beginn, istBeginn, istEnde);
    const bis = von + wp.minuten;
    if (bis > istEnde) {
      throw new Error(`Zusätzliche Pause ab ${wp.beginn} reicht über das Dienstende hinaus.`);
    }
    const ueberschneidung = weiterePausen.find((p) => von < p.bis && p.von < bis);
    if (ueberschneidung) {
      throw new Error(
        `Zusätzliche Pause ab ${wp.beginn} überschneidet sich mit der Pause ab ${formatUhrzeit(ueberschneidung.von)}.`,
      );
    }
    weiterePausen.push({ von, bis });
    ist = pauseEinfuegen(ist, von, bis);
  }
  ist = zusammenfassenSegmente(ist);

  const istZeiten = zeiten(ist);
  const positionen = ermittlePositionen(planSegmente, ist, istBeginn, istEnde, weiterePausen);

  return {
    dienst,
    plan,
    ist: istZeiten,
    ueberstunden: istZeiten.arbeit - plan.arbeit,
    pauseAusgefallen: positionen
      .filter((p) => p.art === "PAUSE_AUSGEFALLEN" || p.art === "PAUSE_VERKUERZT")
      .reduce((summe, p) => summe + p.minuten, 0),
    positionen,
    hinweise: pruefeRegeln(ist),
  };
}

/**
 * Zerlegt den Unterschied zwischen Plan und Ist in einzelne Positionen.
 * Die Summe der Positionen ist immer gleich Ist-Arbeit − Plan-Arbeit.
 */
function ermittlePositionen(
  plan: readonly Segment[],
  ist: readonly Segment[],
  istBeginn: Minuten,
  istEnde: Minuten,
  weiterePausen: ReadonlyArray<{ von: Minuten; bis: Minuten }>,
): Position[] {
  const positionen: Position[] = [];
  const hinzufuegen = (art: PositionArt, von: Minuten, bis: Minuten, minuten: number) => {
    if (minuten !== 0 && bis > von) positionen.push({ art, von, bis, minuten });
  };

  const planBeginn = plan[0]?.von;
  const planEnde = plan.at(-1)?.bis;
  if (planBeginn === undefined || planEnde === undefined) {
    hinzufuegen("DIENST_AN_FREIEM_TAG", istBeginn, istEnde, anteil(ist, "ARBEIT", istBeginn, istEnde));
    return positionen;
  }

  // Ränder: früher/später begonnen, länger geblieben/früher gegangen.
  if (istBeginn < planBeginn) {
    const bis = Math.min(planBeginn, istEnde);
    hinzufuegen("FRUEHER_BEGINN", istBeginn, bis, anteil(ist, "ARBEIT", istBeginn, bis));
  }
  if (istBeginn > planBeginn) {
    const bis = Math.min(istBeginn, planEnde);
    hinzufuegen("SPAETERER_BEGINN", planBeginn, bis, -anteil(plan, "ARBEIT", planBeginn, bis));
  }

  // Mitte: Pausen, in denen gearbeitet wurde, und zusätzliche Pausen.
  const mitteVon = Math.max(istBeginn, planBeginn);
  const mitteBis = Math.min(istEnde, planEnde);
  for (const s of plan) {
    if (s.art !== "PAUSE") continue;
    const von = Math.max(s.von, mitteVon);
    const bis = Math.min(s.bis, mitteBis);
    if (bis <= von) continue;
    const gearbeitet = zuschneiden(ist, von, bis).filter((x) => x.art === "ARBEIT");
    const minuten = gearbeitet.reduce((summe, x) => summe + (x.bis - x.von), 0);
    const art = anteil(ist, "PAUSE", von, bis) === 0 ? "PAUSE_AUSGEFALLEN" : "PAUSE_VERKUERZT";
    hinzufuegen(art, gearbeitet[0]?.von ?? von, gearbeitet.at(-1)?.bis ?? bis, minuten);
  }
  for (const wp of weiterePausen) {
    for (const s of plan) {
      if (s.art !== "ARBEIT") continue;
      const von = Math.max(wp.von, s.von, mitteVon);
      const bis = Math.min(wp.bis, s.bis, mitteBis);
      if (bis > von) hinzufuegen("ZUSAETZLICHE_PAUSE", von, bis, -anteil(ist, "PAUSE", von, bis));
    }
  }

  if (istEnde > planEnde) {
    const von = Math.max(planEnde, istBeginn);
    hinzufuegen("SPAETERES_ENDE", von, istEnde, anteil(ist, "ARBEIT", von, istEnde));
  }
  if (istEnde < planEnde) {
    const von = Math.max(istEnde, planBeginn);
    hinzufuegen("FRUEHERES_ENDE", von, planEnde, -anteil(plan, "ARBEIT", von, planEnde));
  }

  return positionen.sort((a, b) => a.von - b.von);
}

/** Kurzname einer Position, z. B. "Länger geblieben". */
export const POSITIONSNAME: Record<PositionArt, string> = {
  FRUEHER_BEGINN: "Früher begonnen",
  SPAETERER_BEGINN: "Später begonnen",
  SPAETERES_ENDE: "Länger geblieben",
  FRUEHERES_ENDE: "Früher gegangen",
  PAUSE_AUSGEFALLEN: "Pause ausgefallen",
  PAUSE_VERKUERZT: "Pause verkürzt, gearbeitet",
  ZUSAETZLICHE_PAUSE: "Zusätzliche Pause",
  DIENST_AN_FREIEM_TAG: "Dienst am freien Tag",
};

/** "Länger geblieben 15:30–16:10: +0:40" */
export function beschreibePosition(p: Position): string {
  return `${POSITIONSNAME[p.art]} ${formatUhrzeit(p.von)}–${formatUhrzeit(p.bis)}: ${formatSaldo(p.minuten)}`;
}
