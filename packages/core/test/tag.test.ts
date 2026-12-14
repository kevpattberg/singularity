import { describe, expect, it } from "vitest";
import {
  berechneTag,
  beschreibePosition,
  dienstvorlage,
  FREI,
  ITW,
  TD,
  TD_LANG,
  type Abweichung,
  type Dienstvorlage,
} from "../src";

function rechne(dienst: Dienstvorlage, abweichung: Abweichung = {}) {
  const e = berechneTag(dienst, abweichung);
  return {
    ...e,
    texte: e.positionen.map(beschreibePosition),
    hinweisArten: e.hinweise.map((h) => h.art),
  };
}

describe("Dienstplan laut Screenshot", () => {
  it("Tagdienst: 7:45 h Arbeit, 30 min Pause, keine Hinweise", () => {
    const e = rechne(TD);
    expect(e.plan.arbeit).toBe(7 * 60 + 45);
    expect(e.plan.pause).toBe(30);
    expect(e.ueberstunden).toBe(0);
    expect(e.positionen).toEqual([]);
    expect(e.hinweise).toEqual([]);
  });

  it("Tagdienst lang (Mi): 9:00 h Arbeit, 45 min Pause, keine Hinweise", () => {
    const e = rechne(TD_LANG);
    expect(e.plan.arbeit).toBe(9 * 60);
    expect(e.plan.pause).toBe(45);
    expect(e.hinweise).toEqual([]);
  });

  it("ITW: 8:00 h Arbeit, 15:30 h Bereitschaft bis 07:00 am Folgetag", () => {
    const e = rechne(ITW);
    expect(e.plan.arbeit).toBe(8 * 60);
    expect(e.plan.bereitschaft).toBe(15 * 60 + 30);
    expect(e.hinweise).toEqual([]);
  });

  it("Woche Mo–Fr ergibt 40:00 h", () => {
    const woche = [TD, TD, TD_LANG, TD, TD].reduce((s, d) => s + berechneTag(d).plan.arbeit, 0);
    expect(woche).toBe(40 * 60);
  });
});

describe("Überstunden durch Beginn und Ende", () => {
  it("länger geblieben", () => {
    const e = rechne(TD, { ende: "16:10" });
    expect(e.ueberstunden).toBe(40);
    expect(e.texte).toEqual(["Länger geblieben 15:30–16:10: +0:40"]);
  });

  it("früher begonnen", () => {
    const e = rechne(TD, { beginn: "06:45" });
    expect(e.ueberstunden).toBe(30);
    expect(e.texte).toEqual(["Früher begonnen 06:45–07:15: +0:30"]);
  });

  it("später begonnen und früher gegangen ergeben Minusstunden", () => {
    const e = rechne(TD, { beginn: "07:45", ende: "14:00" });
    expect(e.ueberstunden).toBe(-120);
    expect(e.texte).toEqual([
      "Später begonnen 07:15–07:45: -0:30",
      "Früher gegangen 14:00–15:30: -1:30",
    ]);
  });

  it("vor der Pause gegangen: Die Pause zählt nicht als ausgefallen", () => {
    const e = rechne(TD, { ende: "11:00" });
    expect(e.ist.arbeit).toBe(3 * 60 + 45);
    expect(e.ueberstunden).toBe(-240);
    expect(e.pauseAusgefallen).toBe(0);
    expect(e.texte).toEqual(["Früher gegangen 11:00–15:30: -4:00"]);
  });

  it("ITW: Ende am nächsten Morgen nach 07:00 ist Arbeit, nicht Bereitschaft", () => {
    const e = rechne(ITW, { ende: "08:30" });
    expect(e.ueberstunden).toBe(90);
    expect(e.ist.bereitschaft).toBe(15 * 60 + 30);
    expect(e.texte).toEqual(["Länger geblieben 07:00+1–08:30+1: +1:30"]);
    // Die Arbeit nach der Bereitschaft ist eine eigene Phase: keine Pausenpflicht für 1:30 h.
    expect(e.hinweise).toEqual([]);
  });

  it("ITW: früher aus der Bereitschaft heraus ändert die Überstunden nicht", () => {
    const e = rechne(ITW, { ende: "23:00+0" });
    expect(e.ueberstunden).toBe(0);
    expect(e.ist.bereitschaft).toBe(7 * 60 + 30);
    expect(e.positionen).toEqual([]);
  });
});

describe("ausgefallene und verkürzte Pausen", () => {
  it("Tagdienst ohne Pause: +0:30 und zwei gesetzliche Hinweise", () => {
    const e = rechne(TD, { pausen: [0] });
    expect(e.ueberstunden).toBe(30);
    expect(e.pauseAusgefallen).toBe(30);
    expect(e.texte).toEqual(["Pause ausgefallen 12:00–12:30: +0:30"]);
    expect(e.hinweisArten).toEqual(["PAUSE_UNTER_GESETZ", "MEHR_ALS_6H_OHNE_PAUSE"]);
    expect(e.hinweise[0]?.text).toContain("30 min nötig bei 8:15 h Arbeit, 0 min genommen");
    expect(e.hinweise[1]?.text).toContain("8:15 h am Stück");
  });

  it("Pause auf 10 min verkürzt: zählt nicht als Ruhepause", () => {
    const e = rechne(TD, { pausen: [10] });
    expect(e.ueberstunden).toBe(20);
    expect(e.texte).toEqual(["Pause verkürzt, gearbeitet 12:10–12:30: +0:20"]);
    expect(e.hinweisArten).toEqual(["PAUSE_UNTER_GESETZ", "MEHR_ALS_6H_OHNE_PAUSE"]);
  });

  it("Pause auf 15 min verkürzt: Ruhepause, aber zu kurz für 8 h", () => {
    const e = rechne(TD, { pausen: [15] });
    expect(e.ueberstunden).toBe(15);
    expect(e.hinweisArten).toEqual(["PAUSE_UNTER_GESETZ"]);
  });

  it("Mittwoch: zweite Pause ausgefallen → über 9 h, 45 min Pflicht", () => {
    const e = rechne(TD_LANG, { pausen: [null, 0] });
    expect(e.ist.arbeit).toBe(9 * 60 + 15);
    expect(e.ueberstunden).toBe(15);
    expect(e.texte).toEqual(["Pause ausgefallen 16:00–16:15: +0:15"]);
    expect(e.hinweisArten).toEqual(["PAUSE_UNTER_GESETZ"]);
  });

  it("Mittwoch: zweite Pause ausgefallen und länger geblieben", () => {
    const e = rechne(TD_LANG, { pausen: [null, 0], ende: "17:20" });
    expect(e.ueberstunden).toBe(35);
    expect(e.texte).toEqual([
      "Pause ausgefallen 16:00–16:15: +0:15",
      "Länger geblieben 17:00–17:20: +0:20",
    ]);
  });

  it("ITW ohne Mittagspause: 8:30 h am Stück", () => {
    const e = rechne(ITW, { pausen: [0] });
    expect(e.ueberstunden).toBe(30);
    expect(e.hinweisArten).toEqual(["PAUSE_UNTER_GESETZ", "MEHR_ALS_6H_OHNE_PAUSE"]);
  });

  it("über 10 h Normalarbeitszeit", () => {
    const e = rechne(TD_LANG, { ende: "18:30" });
    expect(e.ist.arbeit).toBe(10 * 60 + 30);
    expect(e.hinweisArten).toEqual(["UEBER_10H"]);
  });
});

describe("zusätzliche Pausen und freie Tage", () => {
  it("zusätzliche Pause im Dienst verringert die Arbeitszeit", () => {
    const e = rechne(TD, { weiterePausen: [{ beginn: "14:00", minuten: 15 }] });
    expect(e.ueberstunden).toBe(-15);
    expect(e.texte).toEqual(["Zusätzliche Pause 14:00–14:15: -0:15"]);
  });

  it("Pause verschoben (12:00 ausgefallen, 13:00 genommen) ergibt ±0", () => {
    const e = rechne(TD, { pausen: [0], weiterePausen: [{ beginn: "13:00", minuten: 30 }] });
    expect(e.ueberstunden).toBe(0);
    expect(e.hinweise).toEqual([]);
  });

  it("Einspringen am freien Tag: alles ist Überstunde", () => {
    const e = rechne(FREI, {
      beginn: "08:00",
      ende: "14:30",
      weiterePausen: [{ beginn: "12:00", minuten: 30 }],
    });
    expect(e.ueberstunden).toBe(6 * 60);
    expect(e.texte).toEqual(["Dienst am freien Tag 08:00–14:30: +6:00"]);
    expect(e.hinweise).toEqual([]);
  });

  it("freier Tag ohne Angaben: nichts zu rechnen", () => {
    const e = rechne(FREI);
    expect(e.ueberstunden).toBe(0);
    expect(e.positionen).toEqual([]);
  });
});

describe("Eingabefehler", () => {
  it.each<[string, Dienstvorlage, Abweichung, RegExp]>([
    ["Ende vor Beginn", TD, { beginn: "10:00", ende: "09:00+0" }, /nicht nach dem Beginn/],
    ["zu viele Pausen", TD, { pausen: [0, 0] }, /1 geplante Pause/],
    ["Pause länger als geplant", TD, { pausen: [45] }, /zwischen 0 und 30/],
    ["negative Pause", TD, { pausen: [-5] }, /zwischen 0 und 30/],
    ["Uhrzeit ungültig", TD, { ende: "16.10" }, /Ungültige Uhrzeit/],
    ["freier Tag nur mit Beginn", FREI, { beginn: "08:00" }, /Beginn und Ende/],
    ["freier Tag nur mit Ende", FREI, { ende: "14:00" }, /Beginn und Ende/],
    ["zusätzliche Pause außerhalb", TD, { weiterePausen: [{ beginn: "18:00", minuten: 15 }] }, /außerhalb/],
    ["zusätzliche Pause über das Ende", TD, { weiterePausen: [{ beginn: "15:20", minuten: 15 }] }, /über das Dienstende/],
    [
      "überlappende zusätzliche Pausen",
      TD,
      { weiterePausen: [{ beginn: "13:00", minuten: 30 }, { beginn: "13:15", minuten: 30 }] },
      /überschneidet/,
    ],
  ])("%s", (_name, dienst, abweichung, fehler) => {
    expect(() => berechneTag(dienst, abweichung)).toThrow(fehler);
  });
});

describe("Dienstvorlagen prüfen", () => {
  it("lehnt Lücken ab", () => {
    expect(() =>
      dienstvorlage("X", "geteilt", [
        ["ARBEIT", "07:00", "11:00"],
        ["ARBEIT", "17:00", "20:00"],
      ]),
    ).toThrow(/lückenlos/);
  });

  it("lehnt Abschnitte ohne Dauer ab", () => {
    expect(() => dienstvorlage("X", "leer", [["ARBEIT", "07:00", "07:00"]])).toThrow(/endet nicht nach/);
  });

  it("lehnt eine Pause am Anfang ab", () => {
    expect(() =>
      dienstvorlage("X", "Pause zuerst", [
        ["PAUSE", "07:00", "07:30"],
        ["ARBEIT", "07:30", "12:00"],
      ]),
    ).toThrow(/nicht mit einer Pause/);
  });
});
