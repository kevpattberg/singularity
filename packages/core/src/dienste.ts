import { formatUhrzeit, parseUhrzeit, wochentag, type Minuten } from "./zeit";

/**
 * ARBEIT:       Normalarbeitszeit, zählt für Überstunden.
 * PAUSE:        Pause.
 * BEREITSCHAFT: Bereitschaftsdienst. Wird getrennt ausgewiesen und zählt
 *               nicht als Normalarbeitszeit.
 */
export type SegmentArt = "ARBEIT" | "PAUSE" | "BEREITSCHAFT";

export interface Segment {
  readonly art: SegmentArt;
  readonly von: Minuten;
  readonly bis: Minuten;
}

export interface Dienstvorlage {
  /** Kürzel wie im Dienstplan, z. B. "TD". */
  readonly kuerzel: string;
  readonly name: string;
  /** Lückenlos aufeinanderfolgende Abschnitte. Leer = dienstfrei. */
  readonly segmente: readonly Segment[];
}

/**
 * Legt eine Dienstvorlage an und prüft sie.
 *
 * @example
 * dienstvorlage("TD", "Tagdienst", [
 *   ["ARBEIT", "07:15", "12:00"],
 *   ["PAUSE", "12:00", "12:30"],
 *   ["ARBEIT", "12:30", "15:30"],
 * ]);
 */
export function dienstvorlage(
  kuerzel: string,
  name: string,
  abschnitte: ReadonlyArray<readonly [SegmentArt, string, string]>,
): Dienstvorlage {
  const segmente = abschnitte.map(([art, von, bis]) => ({
    art,
    von: parseUhrzeit(von),
    bis: parseUhrzeit(bis),
  }));
  pruefeSegmente(kuerzel, segmente);
  return { kuerzel, name, segmente };
}

function pruefeSegmente(kuerzel: string, segmente: readonly Segment[]): void {
  segmente.forEach((s, i) => {
    if (s.bis <= s.von) {
      throw new Error(
        `Dienst ${kuerzel}: Abschnitt ${formatUhrzeit(s.von)}–${formatUhrzeit(s.bis)} endet nicht nach seinem Beginn.`,
      );
    }
    const vorher = segmente[i - 1];
    if (vorher && vorher.bis !== s.von) {
      throw new Error(
        `Dienst ${kuerzel}: Abschnitte müssen lückenlos aufeinander folgen (${formatUhrzeit(vorher.bis)} ≠ ${formatUhrzeit(s.von)}). Geteilte Dienste werden noch nicht unterstützt.`,
      );
    }
  });
  const erstes = segmente[0];
  const letztes = segmente.at(-1);
  if (erstes?.art === "PAUSE" || letztes?.art === "PAUSE") {
    throw new Error(`Dienst ${kuerzel}: Ein Dienst darf nicht mit einer Pause beginnen oder enden.`);
  }
}

/** ISO-Wochentag (1 = Montag … 7 = Sonntag) → Kürzel der Dienstvorlage, null = frei. */
export type Wochenplan = Readonly<Record<1 | 2 | 3 | 4 | 5 | 6 | 7, string | null>>;

export interface Dienstplan {
  readonly vorlagen: readonly Dienstvorlage[];
  readonly wochenplan: Wochenplan;
}

export const FREI: Dienstvorlage = { kuerzel: "FREI", name: "dienstfrei", segmente: [] };

/** Sucht eine Vorlage über ihr Kürzel. */
export function findeVorlage(plan: Dienstplan, kuerzel: string): Dienstvorlage {
  if (kuerzel === FREI.kuerzel) return FREI;
  const vorlage = plan.vorlagen.find((v) => v.kuerzel === kuerzel);
  if (!vorlage) {
    throw new Error(`Unbekannter Dienst "${kuerzel}".`);
  }
  return vorlage;
}

/**
 * Welcher Dienst gilt an einem Datum? Ein ausdrücklich angegebenes Kürzel hat
 * Vorrang vor dem Wochenplan.
 */
export function dienstAm(plan: Dienstplan, datum: string, kuerzel?: string): Dienstvorlage {
  if (kuerzel !== undefined) return findeVorlage(plan, kuerzel);
  const ausWochenplan = plan.wochenplan[wochentag(datum)];
  return ausWochenplan === null ? FREI : findeVorlage(plan, ausWochenplan);
}

/** Summe der Minuten einer Art. */
export function dauer(segmente: readonly Segment[], art: SegmentArt): number {
  return segmente.reduce((summe, s) => (s.art === art ? summe + (s.bis - s.von) : summe), 0);
}
