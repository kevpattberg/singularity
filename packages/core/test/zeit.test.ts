import { describe, expect, it } from "vitest";
import {
  aufloesenEnde,
  aufloesenImBereich,
  formatDauer,
  formatSaldo,
  formatUhrzeit,
  parseUhrzeit,
  wochentag,
} from "../src";

describe("parseUhrzeit / formatUhrzeit", () => {
  it.each([
    ["07:15", 435],
    ["7:15", 435],
    ["00:00", 0],
    ["24:00", 1440],
    ["07:00+1", 1860],
    ["07:00 + 1", 1860],
    ["13:00+0", 780],
  ])("%s → %i", (text, minuten) => {
    expect(parseUhrzeit(text)).toBe(minuten);
  });

  it.each(["7", "07:60", "25:00", "24:01", "abc", "07:15+", ""])("lehnt %j ab", (text) => {
    expect(() => parseUhrzeit(text)).toThrow(/Ungültige Uhrzeit/);
  });

  it("formatiert auch Zeiten am Folgetag", () => {
    expect(formatUhrzeit(435)).toBe("07:15");
    expect(formatUhrzeit(1860)).toBe("07:00+1");
  });
});

describe("aufloesenEnde", () => {
  it("nimmt bei einem Tagdienst den gleichen Tag", () => {
    expect(aufloesenEnde("16:10", 435, 930)).toBe(970);
  });

  it("nimmt bei ITW (Ende 07:00+1) den Folgetag", () => {
    expect(aufloesenEnde("08:30", 420, 1860)).toBe(1950);
  });

  it("nimmt ohne Plan den ersten Zeitpunkt nach dem Beginn", () => {
    expect(aufloesenEnde("14:00", 480)).toBe(840);
    expect(aufloesenEnde("02:00", 1200)).toBe(1560);
  });

  it("lässt sich mit +0 / +1 festlegen", () => {
    expect(aufloesenEnde("13:00+0", 420, 1860)).toBe(780);
    expect(aufloesenEnde("16:00+1", 435, 930)).toBe(2400);
  });

  it("lehnt ein Ende vor dem Beginn ab", () => {
    expect(() => aufloesenEnde("07:00+0", 435)).toThrow(/nicht nach dem Beginn/);
  });
});

describe("aufloesenImBereich", () => {
  it("wählt den Tag, an dem die Uhrzeit im Bereich liegt", () => {
    expect(aufloesenImBereich("12:00", 435, 930)).toBe(720);
    expect(aufloesenImBereich("02:00", 420, 1860)).toBe(1560);
  });

  it("lehnt Zeiten außerhalb ab", () => {
    expect(() => aufloesenImBereich("18:00", 435, 930)).toThrow(/außerhalb/);
  });
});

describe("Dauer und Saldo", () => {
  it.each([
    [0, "0:00", "0:00"],
    [40, "0:40", "+0:40"],
    [75, "1:15", "+1:15"],
    [-30, "-0:30", "-0:30"],
    [600, "10:00", "+10:00"],
  ])("%i min", (minuten, dauer, saldo) => {
    expect(formatDauer(minuten)).toBe(dauer);
    expect(formatSaldo(minuten)).toBe(saldo);
  });
});

describe("wochentag", () => {
  it("liefert ISO-Wochentage", () => {
    expect(wochentag("2026-12-14")).toBe(1); // Montag
    expect(wochentag("2026-12-16")).toBe(3); // Mittwoch
    expect(wochentag("2026-12-20")).toBe(7); // Sonntag
  });

  it.each(["2026-02-30", "14.12.2026", "2026-13-01"])("lehnt %s ab", (datum) => {
    expect(() => wochentag(datum)).toThrow(/Ungültiges Datum/);
  });
});
