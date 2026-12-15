import { dienstAm, type Dienstplan, type Dienstvorlage, type Segment } from "@singularity/core";
import type { GespeicherteNotiz } from "./speicher";

export type PausenModus = "voll" | "kurz" | "aus";

/** Der Zustand des Eingabeformulars. Leere Felder bedeuten „wie geplant“. */
export interface Formular {
  readonly id: string | null;
  readonly datum: string;
  /** Kürzel, "" = laut Wochenplan. */
  readonly dienst: string;
  readonly beginn: string;
  readonly ende: string;
  /** null = automatisch erkennen, sonst ausdrücklich gleicher Tag / Folgetag. */
  readonly endeFolgetag: boolean | null;
  readonly pausen: ReadonlyArray<{ readonly modus: PausenModus; readonly minuten: string }>;
  readonly weitere: ReadonlyArray<{ readonly beginn: string; readonly minuten: string }>;
  readonly grund: string;
  /** "" = noch offen. */
  readonly nachgetragenAm: string;
  readonly erstelltAm: string;
}

export function geplantePausen(dienst: Dienstvorlage): Segment[] {
  return dienst.segmente.filter((s) => s.art === "PAUSE");
}

export function dienstImFormular(f: Formular, plan: Dienstplan): Dienstvorlage {
  return dienstAm(plan, f.datum, f.dienst === "" ? undefined : f.dienst);
}

/** Setzt die Pausenzeilen passend zum gewählten Dienst zurück. */
export function pausenZuruecksetzen(f: Formular, plan: Dienstplan, modus: PausenModus = "voll"): Formular {
  let dienst: Dienstvorlage;
  try {
    dienst = dienstImFormular(f, plan);
  } catch {
    return { ...f, pausen: [] };
  }
  return { ...f, pausen: geplantePausen(dienst).map(() => ({ modus, minuten: "" })) };
}

export function leeresFormular(datum: string, plan: Dienstplan): Formular {
  return pausenZuruecksetzen(
    {
      id: null,
      datum,
      dienst: "",
      beginn: "",
      ende: "",
      endeFolgetag: null,
      pausen: [],
      weitere: [],
      grund: "",
      nachgetragenAm: "",
      erstelltAm: "",
    },
    plan,
  );
}

const ENDE_MIT_TAG = /^(\d{1,2}:\d{2})\s*\+\s*(\d)$/;

export function formularAusNotiz(n: GespeicherteNotiz, plan: Dienstplan): Formular {
  const leer = pausenZuruecksetzen({ ...leeresFormular(n.datum, plan), dienst: n.dienst ?? "" }, plan);
  let dienst: Dienstvorlage | null = null;
  try {
    dienst = dienstImFormular(leer, plan);
  } catch {
    dienst = null;
  }
  const geplant = dienst ? geplantePausen(dienst) : [];
  const treffer = n.ende ? ENDE_MIT_TAG.exec(n.ende) : null;
  return {
    ...leer,
    id: n.id,
    beginn: n.beginn ?? "",
    ende: treffer ? treffer[1]! : (n.ende ?? ""),
    endeFolgetag: treffer ? treffer[2] !== "0" : null,
    pausen: geplant.map((p, i) => {
      const genommen = n.pausen?.[i];
      if (genommen === null || genommen === undefined || genommen >= p.bis - p.von) {
        return { modus: "voll" as const, minuten: "" };
      }
      return genommen === 0 ? { modus: "aus" as const, minuten: "" } : { modus: "kurz" as const, minuten: String(genommen) };
    }),
    weitere: (n.weiterePausen ?? []).map((w) => ({ beginn: w.beginn, minuten: String(w.minuten) })),
    grund: n.grund ?? "",
    nachgetragenAm: n.nachgetragenAm ?? "",
    erstelltAm: n.erstelltAm ?? "",
  };
}

function ganzzahl(text: string, feld: string): number {
  const wert = Number(text.trim());
  if (text.trim() === "" || !Number.isInteger(wert) || wert < 0) {
    throw new Error(`${feld}: Bitte eine ganze Zahl an Minuten eingeben.`);
  }
  return wert;
}

/**
 * Baut aus dem Formular eine Notiz. Wirft bei unvollständigen Angaben
 * einen Fehler mit verständlichem Text.
 */
export function notizAusFormular(f: Formular, id: string, jetzt: string): GespeicherteNotiz {
  const pausen: Array<number | null> = f.pausen.map((p, i) => {
    if (p.modus === "voll") return null;
    if (p.modus === "aus") return 0;
    return ganzzahl(p.minuten, `Pause ${i + 1}`);
  });
  while (pausen.length > 0 && pausen.at(-1) === null) pausen.pop();

  const weiterePausen = f.weitere
    .filter((w) => w.beginn !== "" || w.minuten !== "")
    .map((w, i) => {
      if (w.beginn === "") throw new Error(`Zusätzliche Pause ${i + 1}: Beginn fehlt.`);
      return { beginn: w.beginn, minuten: ganzzahl(w.minuten, `Zusätzliche Pause ${i + 1}`) };
    });

  const ende = f.ende === "" ? undefined : f.endeFolgetag === null ? f.ende : `${f.ende}+${f.endeFolgetag ? 1 : 0}`;
  const grund = f.grund.trim();

  const notiz: Record<string, unknown> = {
    id,
    datum: f.datum,
    dienst: f.dienst || undefined,
    beginn: f.beginn || undefined,
    ende,
    pausen: pausen.length > 0 ? pausen : undefined,
    weiterePausen: weiterePausen.length > 0 ? weiterePausen : undefined,
    grund: grund || undefined,
    nachgetragenAm: f.nachgetragenAm || undefined,
    erstelltAm: f.erstelltAm || jetzt,
    geaendertAm: jetzt,
  };
  return Object.fromEntries(Object.entries(notiz).filter(([, v]) => v !== undefined)) as unknown as GespeicherteNotiz;
}

/** Hat das Formular überhaupt eine Abweichung? */
export function hatAbweichung(f: Formular): boolean {
  return (
    f.beginn !== "" ||
    f.ende !== "" ||
    f.pausen.some((p) => p.modus !== "voll") ||
    f.weitere.some((w) => w.beginn !== "" || w.minuten !== "")
  );
}
