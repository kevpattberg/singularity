import { describe, expect, it } from "vitest";
import { dienstAm, STANDARD_DIENSTPLAN, zusammenfassen, type Notiz } from "../src";

describe("dienstAm", () => {
  it("nimmt den Dienst aus dem Wochenplan", () => {
    expect(dienstAm(STANDARD_DIENSTPLAN, "2026-12-14").kuerzel).toBe("TD"); // Mo
    expect(dienstAm(STANDARD_DIENSTPLAN, "2026-12-16").kuerzel).toBe("TDL"); // Mi
    expect(dienstAm(STANDARD_DIENSTPLAN, "2026-12-19").kuerzel).toBe("FREI"); // Sa
  });

  it("ein angegebener Dienst hat Vorrang", () => {
    expect(dienstAm(STANDARD_DIENSTPLAN, "2026-12-17", "ITW").kuerzel).toBe("ITW");
  });

  it("unbekannter Dienst ist ein Fehler", () => {
    expect(() => dienstAm(STANDARD_DIENSTPLAN, "2026-12-17", "XYZ")).toThrow(/Unbekannter Dienst/);
  });
});

describe("zusammenfassen", () => {
  const notizen: Notiz[] = [
    { id: "1", datum: "2026-12-14", ende: "16:10", grund: "OP überzogen" }, // +40
    { id: "2", datum: "2026-12-15", pausen: [0], nachgetragenAm: "2026-12-16" }, // +30
    { id: "3", datum: "2026-12-16", pausen: [null, 0], ende: "17:20" }, // +35
    { id: "4", datum: "2026-12-17", dienst: "ITW", ende: "08:30" }, // +90
    { id: "5", datum: "2026-11-27", beginn: "07:45" }, // -30, Vormonat
  ];

  it("summiert gesamt, offen und nachgetragen", () => {
    const z = zusammenfassen(notizen, STANDARD_DIENSTPLAN);
    expect(z.gesamt.ueberstunden).toBe(40 + 30 + 35 + 90 - 30);
    expect(z.nachgetragen.ueberstunden).toBe(30);
    expect(z.offen.ueberstunden).toBe(40 + 35 + 90 - 30);
    expect(z.offen.anzahl).toBe(4);
    expect(z.gesamt.pauseAusgefallen).toBe(30 + 15);
    expect(z.gesamt.tageMitPausenausfall).toBe(2);
    expect(z.gesamt.tageMitHinweis).toBe(2);
  });

  it("sortiert nach Datum und gruppiert nach Monat", () => {
    const z = zusammenfassen(notizen, STANDARD_DIENSTPLAN);
    expect(z.tage.map((t) => t.notiz.id)).toEqual(["5", "1", "2", "3", "4"]);
    expect(z.monate.map((m) => [m.monat, m.gesamt.ueberstunden, m.offen.ueberstunden])).toEqual([
      ["2026-11", -30, -30],
      ["2026-12", 195, 165],
    ]);
  });

  it("beschränkt auf einen Zeitraum", () => {
    const z = zusammenfassen(notizen, STANDARD_DIENSTPLAN, { von: "2026-12-01", bis: "2026-12-16" });
    expect(z.gesamt.anzahl).toBe(3);
    expect(z.gesamt.ueberstunden).toBe(105);
  });

  it("leere Liste ergibt Nullen", () => {
    const z = zusammenfassen([], STANDARD_DIENSTPLAN);
    expect(z.gesamt).toEqual({
      ueberstunden: 0,
      pauseAusgefallen: 0,
      tageMitPausenausfall: 0,
      tageMitHinweis: 0,
      anzahl: 0,
    });
    expect(z.monate).toEqual([]);
  });
});
