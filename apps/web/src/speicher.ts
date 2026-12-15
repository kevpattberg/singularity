import type { Notiz } from "@singularity/core";
import type { ClaudeLaufzeit, DbFehler, SammlungRef } from "./claude";

/** Eine gespeicherte Notiz mit Zeitstempeln. */
export type GespeicherteNotiz = Notiz & {
  readonly erstelltAm?: string;
  readonly geaendertAm?: string;
};

export type Quelle = "claude" | "lokal";

export interface Lieferung {
  readonly notizen: GespeicherteNotiz[];
  /** false = vorläufiger Stand (Cache), der noch bestätigt wird. */
  readonly bestaetigt: boolean;
}

export interface Speicher {
  readonly quelle: Quelle;
  /** Einmal abonnieren; liefert bei jeder Änderung die ganze Liste. */
  abonnieren(next: (l: Lieferung) => void, fehler: (text: string) => void): () => void;
  speichern(n: GespeicherteNotiz): Promise<void>;
  loeschen(id: string): Promise<void>;
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function text(wert: unknown): string | undefined {
  return typeof wert === "string" && wert.length > 0 && wert.length <= 500 ? wert : undefined;
}

/**
 * Liest ein gespeichertes Dokument. Gespeicherte Daten gelten als
 * unsicher: Nur bekannte Felder mit passendem Typ werden übernommen.
 */
export function ausDokument(id: string, daten: unknown): GespeicherteNotiz | null {
  if (typeof daten !== "object" || daten === null) return null;
  const d = daten as Record<string, unknown>;
  const datum = text(d.datum);
  if (!datum || !DATUM.test(datum)) return null;

  const pausen = Array.isArray(d.pausen)
    ? d.pausen.map((p) => (typeof p === "number" && Number.isFinite(p) ? p : null))
    : undefined;
  const weiterePausen = Array.isArray(d.weiterePausen)
    ? d.weiterePausen.flatMap((p) => {
        if (typeof p !== "object" || p === null) return [];
        const beginn = text((p as Record<string, unknown>).beginn);
        const minuten = (p as Record<string, unknown>).minuten;
        return beginn && typeof minuten === "number" ? [{ beginn, minuten }] : [];
      })
    : undefined;

  const felder = {
    id,
    datum,
    dienst: text(d.dienst),
    beginn: text(d.beginn),
    ende: text(d.ende),
    pausen,
    weiterePausen,
    grund: text(d.grund),
    nachgetragenAm: text(d.nachgetragenAm),
    erstelltAm: text(d.erstelltAm),
    geaendertAm: text(d.geaendertAm),
  };
  return ohneLeere(felder) as unknown as GespeicherteNotiz;
}

/** Wandelt eine Notiz in ein speicherbares Dokument (ohne id, ohne leere Felder). */
export function zuDokument(n: GespeicherteNotiz): Record<string, unknown> {
  const { id: _id, ...rest } = n;
  return ohneLeere(rest);
}

function ohneLeere<T extends Record<string, unknown>>(o: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
}

function fehlertext(e: unknown): string {
  const code = (e as DbFehler | undefined)?.code;
  if (code === "quota_exceeded") return "Der Speicher ist voll. Bitte alte Notizen löschen.";
  if (code === "invalid_argument") return "Speichern nicht erlaubt (nur Leserechte?).";
  if (code === "revoked") return "Die Verbindung zum Speicher wurde getrennt.";
  return "Der Speicher ist gerade nicht erreichbar.";
}

/** Führt Schreibzugriffe auf dasselbe Dokument nacheinander aus und wiederholt einmal bei „unavailable“. */
function schreibwarteschlange() {
  const laufend = new Map<string, Promise<unknown>>();
  return function nacheinander(id: string, schreiben: () => Promise<void>): Promise<void> {
    const versuch = async () => {
      try {
        await schreiben();
      } catch (e) {
        if ((e as DbFehler | undefined)?.code !== "unavailable") throw e;
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 800));
        await schreiben();
      }
    };
    const vorher = laufend.get(id) ?? Promise.resolve();
    const jetzt = vorher.catch(() => undefined).then(versuch);
    laufend.set(id, jetzt);
    return jetzt.catch((e: unknown) => {
      throw new Error(fehlertext(e));
    });
  };
}

/** Speicher in Claude: privat je Person unter data/users/<id>/, auf allen Geräten gleich. */
export async function claudeSpeicher(laufzeit: ClaudeLaufzeit): Promise<Speicher | null> {
  try {
    const [db, nutzer] = await Promise.all([laufzeit.use("db"), laufzeit.use("user")]);
    if (!db || !nutzer) return null;
    const uid = await nutzer.id();
    if (!uid) return null;
    const sammlung: SammlungRef = db.collection(`data/users/${uid}/lists/notizen`);
    const nacheinander = schreibwarteschlange();
    return {
      quelle: "claude",
      abonnieren(next, fehler) {
        return sammlung.onSnapshot(
          (snap) =>
            next({
              notizen: snap.docs
                .filter((d) => d.exists)
                .map((d) => ausDokument(d.id, d.data()))
                .filter((n): n is GespeicherteNotiz => n !== null),
              bestaetigt: !snap.metadata.fromCache,
            }),
          (e) => fehler(fehlertext(e)),
        );
      },
      speichern: (n) => nacheinander(n.id, () => sammlung.doc(n.id).set(zuDokument(n))),
      loeschen: (id) => nacheinander(id, () => sammlung.doc(id).delete()),
    };
  } catch {
    return null;
  }
}

const SCHLUESSEL = "ueberstunden-notizen-v1";

/** Ersatz, wenn die Seite außerhalb von Claude läuft: nur in diesem Browser. */
export function lokalerSpeicher(ablage: Storage | null = sichererLocalStorage()): Speicher {
  let imSpeicher: Record<string, Record<string, unknown>> = {};
  const lesen = (): Record<string, Record<string, unknown>> => {
    if (!ablage) return imSpeicher;
    try {
      const roh = JSON.parse(ablage.getItem(SCHLUESSEL) ?? "{}") as unknown;
      return typeof roh === "object" && roh !== null ? (roh as Record<string, Record<string, unknown>>) : {};
    } catch {
      return {};
    }
  };
  const schreiben = (alles: Record<string, Record<string, unknown>>) => {
    imSpeicher = alles;
    ablage?.setItem(SCHLUESSEL, JSON.stringify(alles));
  };
  const zuhoerer = new Set<(l: Lieferung) => void>();
  const melden = () => {
    const notizen = Object.entries(lesen())
      .map(([id, d]) => ausDokument(id, d))
      .filter((n): n is GespeicherteNotiz => n !== null);
    for (const z of zuhoerer) z({ notizen, bestaetigt: true });
  };
  return {
    quelle: "lokal",
    abonnieren(next) {
      zuhoerer.add(next);
      queueMicrotask(melden);
      const beiAenderung = (e: StorageEvent) => {
        if (e.key === SCHLUESSEL) melden();
      };
      window.addEventListener("storage", beiAenderung);
      return () => {
        zuhoerer.delete(next);
        window.removeEventListener("storage", beiAenderung);
      };
    },
    async speichern(n) {
      schreiben({ ...lesen(), [n.id]: zuDokument(n) });
      melden();
    },
    async loeschen(id) {
      const { [id]: _weg, ...rest } = lesen();
      schreiben(rest);
      melden();
    },
  };
}

function sichererLocalStorage(): Storage | null {
  try {
    const s = window.localStorage;
    s.getItem(SCHLUESSEL);
    return s;
  } catch {
    return null;
  }
}

/** Neue, zufällige id für eine Notiz. */
export function neueId(): string {
  const zufall = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return zufall.replace(/[^A-Za-z0-9-]/g, "");
}
