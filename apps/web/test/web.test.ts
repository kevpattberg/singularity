import { berechneNotiz, STANDARD_DIENSTPLAN } from "@singularity/core";
import { describe, expect, it } from "vitest";
import { csv, datumKurz, heute, monatsname, textFuerSystem, zeitraum } from "../src/format";
import { formularAusNotiz, hatAbweichung, leeresFormular, notizAusFormular, pausenZuruecksetzen } from "../src/formular";
import { ausDokument, zuDokument, type GespeicherteNotiz } from "../src/speicher";

const PLAN = STANDARD_DIENSTPLAN;
const JETZT = "2026-12-15T15:00:00.000Z";

describe("Formular ↔ Notiz", () => {
  it("leeres Formular hat die Pausen des Wochenplans (Mi = 2 Pausen)", () => {
    expect(leeresFormular("2026-12-16", PLAN).pausen).toHaveLength(2);
    expect(leeresFormular("2026-12-15", PLAN).pausen).toHaveLength(1);
    expect(leeresFormular("2026-12-19", PLAN).pausen).toHaveLength(0); // Samstag frei
  });

  it("ohne Eingabe keine Abweichung", () => {
    expect(hatAbweichung(leeresFormular("2026-12-15", PLAN))).toBe(false);
  });

  it("Mittwoch: zweite Pause ausgefallen, Ende 17:20", () => {
    const f = { ...leeresFormular("2026-12-16", PLAN), ende: "17:20", grund: " Übergabe " };
    const mitPause = { ...f, pausen: [f.pausen[0]!, { modus: "aus" as const, minuten: "" }] };
    const n = notizAusFormular(mitPause, "a1", JETZT);
    expect(n).toEqual({
      id: "a1",
      datum: "2026-12-16",
      ende: "17:20",
      pausen: [null, 0],
      grund: "Übergabe",
      erstelltAm: JETZT,
      geaendertAm: JETZT,
    });
    expect(berechneNotiz(n, PLAN).ergebnis.ueberstunden).toBe(35);
  });

  it("verkürzte Pause braucht Minuten", () => {
    const f = leeresFormular("2026-12-15", PLAN);
    const kurz = { ...f, pausen: [{ modus: "kurz" as const, minuten: "" }] };
    expect(() => notizAusFormular(kurz, "x", JETZT)).toThrow(/ganze Zahl/);
    const mit = { ...f, pausen: [{ modus: "kurz" as const, minuten: "10" }] };
    expect(notizAusFormular(mit, "x", JETZT).pausen).toEqual([10]);
  });

  it("Folgetag wird ausdrücklich gespeichert und wieder gelesen", () => {
    const f = { ...leeresFormular("2026-12-17", PLAN), dienst: "ITW", ende: "13:00", endeFolgetag: false };
    const n = notizAusFormular(pausenZuruecksetzen(f, PLAN), "x", JETZT);
    expect(n.ende).toBe("13:00+0");
    const zurueck = formularAusNotiz(n, PLAN);
    expect(zurueck.ende).toBe("13:00");
    expect(zurueck.endeFolgetag).toBe(false);
  });

  it("Notiz → Formular → Notiz bleibt gleich", () => {
    const n: GespeicherteNotiz = {
      id: "r1",
      datum: "2026-12-16",
      beginn: "06:50",
      ende: "17:30",
      pausen: [15, 0],
      weiterePausen: [{ beginn: "14:00", minuten: 10 }],
      grund: "Notfall",
      nachgetragenAm: "2026-12-17",
      erstelltAm: "2026-12-16T17:00:00.000Z",
    };
    const wieder = notizAusFormular(formularAusNotiz(n, PLAN), "r1", JETZT);
    expect(wieder).toEqual({ ...n, geaendertAm: JETZT });
  });

  it("Einspringen am freien Tag", () => {
    const f = { ...leeresFormular("2026-12-19", PLAN), dienst: "FREI", beginn: "08:00", ende: "14:30", weitere: [{ beginn: "12:00", minuten: "30" }] };
    const n = notizAusFormular(f, "x", JETZT);
    expect(berechneNotiz(n, PLAN).ergebnis.ueberstunden).toBe(360);
  });
});

describe("gespeicherte Dokumente", () => {
  it("liest nur bekannte Felder mit passendem Typ", () => {
    const n = ausDokument("d1", {
      datum: "2026-12-14",
      ende: "16:10",
      pausen: [0, "x", null],
      weiterePausen: [{ beginn: "13:00", minuten: 15 }, { beginn: 5 }, null],
      grund: "<b>OP</b>",
      fremd: "wird ignoriert",
      nachgetragenAm: 42,
    });
    expect(n).toEqual({
      id: "d1",
      datum: "2026-12-14",
      ende: "16:10",
      pausen: [0, null, null],
      weiterePausen: [{ beginn: "13:00", minuten: 15 }],
      grund: "<b>OP</b>",
    });
  });

  it("verwirft Dokumente ohne gültiges Datum", () => {
    expect(ausDokument("x", { datum: "14.12.2026" })).toBeNull();
    expect(ausDokument("x", null)).toBeNull();
    expect(ausDokument("x", "text")).toBeNull();
  });

  it("speichert ohne id und ohne leere Felder", () => {
    expect(zuDokument({ id: "a", datum: "2026-12-14", ende: "16:10" })).toEqual({ datum: "2026-12-14", ende: "16:10" });
  });
});

describe("Formatierung", () => {
  it("Datum und Monat", () => {
    expect(datumKurz("2026-12-14")).toBe("Mo 14.12.");
    expect(monatsname("2026-12")).toBe("Dezember 2026");
    expect(heute(new Date(2026, 11, 15, 23, 30))).toBe("2026-12-15");
  });

  it("Zeiträume mit Folgetag", () => {
    expect(zeitraum(930, 970)).toBe("15:30–16:10");
    expect(zeitraum(1860, 1950)).toBe("07:00–08:30 am Folgetag");
    expect(zeitraum(420, 1860)).toBe("07:00–07:00 (Folgetag)");
  });

  const zeilen = [
    { id: "1", datum: "2026-12-14", ende: "16:10", grund: 'OP; "lang"' },
    { id: "2", datum: "2026-12-17", dienst: "ITW", ende: "08:30", nachgetragenAm: "2026-12-18" },
  ].map((n) => ({ notiz: n, ergebnis: berechneNotiz(n, PLAN).ergebnis }));

  it("Text für das System", () => {
    expect(textFuerSystem(zeilen)).toBe(
      [
        "Mo 14.12.2026 (TD): +0:40 h",
        "  Länger geblieben 15:30–16:10: +0:40",
        '  Grund: OP; "lang"',
        "",
        "Do 17.12.2026 (ITW): +1:30 h",
        "  Länger geblieben 07:00–08:30 am Folgetag: +1:30",
      ].join("\n"),
    );
  });

  it("CSV mit Semikolon und Anführungszeichen", () => {
    const text = csv(zeilen);
    const reihen = text.replace(/^﻿/, "").trim().split("\r\n");
    expect(reihen).toHaveLength(3);
    expect(reihen[1]).toBe('2026-12-14;TD;+0:40;40;0;Länger geblieben 15:30–16:10: +0:40;;"OP; ""lang""";');
    expect(reihen[2]!.endsWith(";2026-12-18")).toBe(true);
  });
});
