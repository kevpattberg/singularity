/**
 * Zeitangaben als ganze Minuten.
 *
 * Eine Uhrzeit ist die Anzahl Minuten seit 00:00 Uhr des Tages, an dem der
 * Dienst beginnt. Werte ab 1440 liegen am Folgetag ("07:00+1" = 1860).
 *
 * Gerechnet wird mit Wanduhr-Minuten. Die Zeitumstellung in einer Nacht mit
 * Bereitschaft oder Nachtdienst wird nicht korrigiert.
 */
export type Minuten = number;

export const MINUTEN_PRO_TAG = 1440;

const UHRZEIT = /^(\d{1,2}):(\d{2})(?:\s*\+\s*(\d))?$/;

interface GeleseneUhrzeit {
  readonly minuten: Minuten;
  /** true, wenn der Tag mit "+n" ausdrücklich angegeben wurde (auch "+0"). */
  readonly tagExplizit: boolean;
}

function leseUhrzeit(text: string): GeleseneUhrzeit {
  const treffer = UHRZEIT.exec(text.trim());
  if (!treffer) {
    throw new Error(`Ungültige Uhrzeit "${text}". Erwartet wird HH:MM, z. B. "16:10" oder "07:00+1".`);
  }
  const stunden = Number(treffer[1]);
  const minuten = Number(treffer[2]);
  const tage = treffer[3] === undefined ? 0 : Number(treffer[3]);
  if (stunden > 24 || minuten > 59 || (stunden === 24 && minuten !== 0)) {
    throw new Error(`Ungültige Uhrzeit "${text}".`);
  }
  return {
    minuten: tage * MINUTEN_PRO_TAG + stunden * 60 + minuten,
    tagExplizit: treffer[3] !== undefined,
  };
}

/** "07:15" → 435, "07:00+1" → 1860. */
export function parseUhrzeit(text: string): Minuten {
  return leseUhrzeit(text).minuten;
}

/**
 * Liest eine Endzeit, bei der der Tag fehlen darf.
 *
 * Ohne "+n" wird der Tag gewählt, der am besten passt: Gibt es ein geplantes
 * Ende, der Kandidat (heute oder morgen) mit dem kleinsten Abstand dazu, sonst
 * der erste Kandidat nach dem Beginn. Bei einem ITW-Dienst (Ende 07:00+1)
 * wird "08:30" also als 08:30 am Folgetag gelesen. Mit "+0" lässt sich der
 * gleiche Tag erzwingen.
 */
export function aufloesenEnde(text: string, beginn: Minuten, geplantesEnde?: Minuten): Minuten {
  const gelesen = leseUhrzeit(text);
  const kandidaten = gelesen.tagExplizit
    ? [gelesen.minuten]
    : [gelesen.minuten, gelesen.minuten + MINUTEN_PRO_TAG];
  const gueltig = kandidaten.filter((k) => k > beginn);
  if (gueltig.length === 0) {
    throw new Error(`Ende ${text} liegt nicht nach dem Beginn ${formatUhrzeit(beginn)}.`);
  }
  if (geplantesEnde === undefined) {
    return gueltig[0]!;
  }
  return gueltig.reduce((best, k) =>
    Math.abs(k - geplantesEnde) < Math.abs(best - geplantesEnde) ? k : best,
  );
}

/**
 * Liest eine Uhrzeit, die innerhalb von [von, bis) liegen muss, und wählt
 * dafür den passenden Tag.
 */
export function aufloesenImBereich(text: string, von: Minuten, bis: Minuten): Minuten {
  const gelesen = leseUhrzeit(text);
  const kandidaten = gelesen.tagExplizit
    ? [gelesen.minuten]
    : [gelesen.minuten, gelesen.minuten + MINUTEN_PRO_TAG];
  const treffer = kandidaten.find((k) => k >= von && k < bis);
  if (treffer === undefined) {
    throw new Error(
      `Uhrzeit ${text} liegt außerhalb der Dienstzeit ${formatUhrzeit(von)}–${formatUhrzeit(bis)}.`,
    );
  }
  return treffer;
}

function zweistellig(n: number): string {
  return String(n).padStart(2, "0");
}

/** 435 → "07:15", 1860 → "07:00+1". */
export function formatUhrzeit(minuten: Minuten): string {
  const tage = Math.floor(minuten / MINUTEN_PRO_TAG);
  const rest = minuten - tage * MINUTEN_PRO_TAG;
  const text = `${zweistellig(Math.floor(rest / 60))}:${zweistellig(rest % 60)}`;
  if (tage === 0) return text;
  return tage > 0 ? `${text}+${tage}` : `${text}${tage}`;
}

/** 75 → "1:15", -30 → "-0:30". */
export function formatDauer(minuten: number): string {
  const betrag = Math.abs(minuten);
  const text = `${Math.floor(betrag / 60)}:${zweistellig(betrag % 60)}`;
  return minuten < 0 ? `-${text}` : text;
}

/** Saldo mit Vorzeichen: 75 → "+1:15", -30 → "-0:30", 0 → "0:00". */
export function formatSaldo(minuten: number): string {
  return minuten > 0 ? `+${formatDauer(minuten)}` : formatDauer(minuten);
}

const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Prüft ein Datum im Format JJJJ-MM-TT und liefert den ISO-Wochentag (1 = Montag … 7 = Sonntag). */
export function wochentag(datum: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const treffer = DATUM.exec(datum);
  if (!treffer) {
    throw new Error(`Ungültiges Datum "${datum}". Erwartet wird JJJJ-MM-TT.`);
  }
  const jahr = Number(treffer[1]);
  const monat = Number(treffer[2]);
  const tag = Number(treffer[3]);
  const d = new Date(Date.UTC(jahr, monat - 1, tag));
  if (d.getUTCFullYear() !== jahr || d.getUTCMonth() !== monat - 1 || d.getUTCDate() !== tag) {
    throw new Error(`Ungültiges Datum "${datum}".`);
  }
  const js = d.getUTCDay(); // 0 = Sonntag
  return (js === 0 ? 7 : js) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}
