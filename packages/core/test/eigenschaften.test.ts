import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { berechneTag, formatUhrzeit, ITW, TD, TD_LANG, type Abweichung } from "../src";

/** Uhrzeit mit ausdrücklichem Tag, damit der Test nicht von der Auflösung abhängt. */
function mitTag(minuten: number): string {
  const text = formatUhrzeit(minuten);
  return text.includes("+") ? text : `${text}+0`;
}

const fall = fc
  .constantFrom(TD, TD_LANG, ITW)
  .chain((dienst) => {
    const planBeginn = dienst.segmente[0]!.von;
    const planEnde = dienst.segmente.at(-1)!.bis;
    const pausen = dienst.segmente.filter((s) => s.art === "PAUSE");
    return fc.record({
      dienst: fc.constant(dienst),
      beginn: fc.integer({ min: planBeginn - 180, max: planBeginn + 180 }),
      ende: fc.integer({ min: planEnde - 600, max: planEnde + 180 }),
      pausen: fc.tuple(
        ...pausen.map((p) => fc.option(fc.integer({ min: 0, max: p.bis - p.von }), { nil: null })),
      ),
    });
  })
  .filter((f) => f.ende > f.beginn);

describe("Invarianten", () => {
  it("Summe der Positionen = Überstunden; Arbeit + Pause + Bereitschaft = Anwesenheit", () => {
    fc.assert(
      fc.property(fall, (f) => {
        const abweichung: Abweichung = {
          beginn: formatUhrzeit(f.beginn),
          ende: mitTag(f.ende),
          pausen: f.pausen,
        };
        const e = berechneTag(f.dienst, abweichung);
        const summe = e.positionen.reduce((s, p) => s + p.minuten, 0);
        expect(summe).toBe(e.ueberstunden);
        expect(e.ist.arbeit + e.ist.pause + e.ist.bereitschaft).toBe(f.ende - f.beginn);
        expect(e.pauseAusgefallen).toBeGreaterThanOrEqual(0);
        expect(e.ist.beginn).toBe(f.beginn);
        expect(e.ist.ende).toBe(f.ende);
      }),
      { numRuns: 2000 },
    );
  });

  it("ohne Abweichung sind Ist und Plan gleich", () => {
    for (const dienst of [TD, TD_LANG, ITW]) {
      const e = berechneTag(dienst);
      expect(e.ist.arbeit).toBe(e.plan.arbeit);
      expect(e.ist.pause).toBe(e.plan.pause);
      expect(e.ueberstunden).toBe(0);
    }
  });
});
