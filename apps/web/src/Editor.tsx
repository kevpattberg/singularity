import { berechneTag, dienstAm, FREI, type Dienstplan } from "@singularity/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { datumKurz, dienstzeit, positionText, saldo, uhr, zeitraum } from "./format";
import {
  dienstImFormular,
  geplantePausen,
  hatAbweichung,
  notizAusFormular,
  pausenZuruecksetzen,
  type Formular,
  type PausenModus,
} from "./formular";
import type { GespeicherteNotiz } from "./speicher";

const GRUENDE = ["OP überzogen", "Notfall", "Übergabe", "Personalausfall", "Einspringen"];
const MODI: ReadonlyArray<[PausenModus, string]> = [
  ["voll", "Genommen"],
  ["kurz", "Verkürzt"],
  ["aus", "Ausgefallen"],
];

interface Props {
  readonly f: Formular;
  readonly plan: Dienstplan;
  readonly fokus: "beginn" | "ende" | null;
  readonly nurLesen: boolean;
  readonly heute: string;
  readonly vorhandene: (datum: string, ohneId: string | null) => GespeicherteNotiz | undefined;
  readonly aendern: (f: Formular) => void;
  readonly speichern: (f: Formular) => Promise<void>;
  readonly loeschen: (id: string) => void;
  readonly oeffnen: (n: GespeicherteNotiz) => void;
  readonly schliessen: () => void;
}

export function Editor({ f, plan, fokus, nurLesen, heute, vorhandene, aendern, speichern, loeschen, oeffnen, schliessen }: Props) {
  const [loeschenBestaetigen, setLoeschenBestaetigen] = useState(false);
  const [speichert, setSpeichert] = useState(false);
  const beginnRef = useRef<HTMLInputElement>(null);
  const endeRef = useRef<HTMLInputElement>(null);
  const datumRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ziel = fokus === "ende" ? endeRef.current : fokus === "beginn" ? beginnRef.current : datumRef.current;
    ziel?.focus({ preventScroll: true });
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
    // Nur beim Öffnen fokussieren.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const auswertung = useMemo(() => {
    if (!f.datum) return { fehler: "Bitte ein Datum wählen." } as const;
    try {
      const dienst = dienstImFormular(f, plan);
      const ergebnis = berechneTag(dienst, notizAusFormular(f, "vorschau", ""));
      return { dienst, ergebnis } as const;
    } catch (e) {
      return { fehler: (e as Error).message } as const;
    }
  }, [f, plan]);

  let planDienst: string;
  try {
    planDienst = f.datum ? dienstAm(plan, f.datum).kuerzel : "–";
  } catch {
    planDienst = "–";
  }

  let dienst = null;
  try {
    dienst = f.datum ? dienstImFormular(f, plan) : null;
  } catch {
    dienst = null;
  }
  const pausen = dienst ? geplantePausen(dienst) : [];
  const frei = dienst?.segmente.length === 0;
  const doppelt = f.datum ? vorhandene(f.datum, f.id) : undefined;
  const ergebnis = "ergebnis" in auswertung ? auswertung.ergebnis : null;
  const endeUeberNacht = (ergebnis?.ist.ende ?? 0) > 1440;
  const planBeginn = dienst?.segmente[0]?.von;
  const planEnde = dienst?.segmente.at(-1)?.bis;
  const zeigeFolgetag = f.ende !== "" && (f.endeFolgetag !== null || endeUeberNacht || (dienst?.segmente.at(-1)?.bis ?? 0) > 1440);
  const abweichung = hatAbweichung(f);
  const kannSpeichern = !nurLesen && !speichert && ergebnis !== null && abweichung;

  const setze = (teil: Partial<Formular>) => aendern({ ...f, ...teil });
  const setzePause = (i: number, teil: Partial<Formular["pausen"][number]>) =>
    setze({ pausen: f.pausen.map((p, j) => (j === i ? { ...p, ...teil } : p)) });
  const setzeWeitere = (i: number, teil: Partial<Formular["weitere"][number]>) =>
    setze({ weitere: f.weitere.map((w, j) => (j === i ? { ...w, ...teil } : w)) });

  const absenden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kannSpeichern) return;
    setSpeichert(true);
    try {
      await speichern(f);
    } finally {
      setSpeichert(false);
    }
  };

  return (
    <div className="ueberlagerung" onMouseDown={(e) => e.target === e.currentTarget && schliessen()}>
      <form className="blatt" onSubmit={absenden} aria-labelledby="editor-titel">
        <header className="blatt-kopf">
          <h2 id="editor-titel">{f.id ? "Notiz bearbeiten" : "Neue Notiz"}</h2>
          <button type="button" className="leise" onClick={schliessen}>
            Schließen
          </button>
        </header>

        <div className="blatt-inhalt">
          <div className="reihe">
            <label className="feld">
              <span>Datum</span>
              <input
                ref={datumRef}
                id="f-datum"
                type="date"
                value={f.datum}
                onChange={(e) => aendern(pausenZuruecksetzen({ ...f, datum: e.target.value }, plan))}
                required
              />
            </label>
            <label className="feld">
              <span>Dienst</span>
              <select
                id="f-dienst"
                value={f.dienst}
                onChange={(e) => aendern(pausenZuruecksetzen({ ...f, dienst: e.target.value }, plan))}
              >
                <option value="">laut Plan ({planDienst === "FREI" ? "frei" : planDienst})</option>
                {[...plan.vorlagen, FREI].map((v) => (
                  <option key={v.kuerzel} value={v.kuerzel}>
                    {v.kuerzel === "FREI" ? "frei / eingesprungen" : `${v.kuerzel} · ${v.name}`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {dienst && (
            <p className="plan-zeile">
              Plan: {frei ? "dienstfrei" : dienstzeit(dienst)}
              {pausen.map((p) => ` · Pause ${zeitraum(p.von, p.bis)}`).join("")}
              {dienst.segmente
                .filter((s) => s.art === "BEREITSCHAFT")
                .map((s) => ` · Bereitschaft ab ${zeitraum(s.von, s.bis).split("–")[0]}`)
                .join("")}
            </p>
          )}

          {doppelt && (
            <p className="warnung">
              Für {datumKurz(doppelt.datum)} gibt es schon eine Notiz.{" "}
              <button type="button" className="link" onClick={() => oeffnen(doppelt)}>
                Diese öffnen
              </button>
            </p>
          )}

          <fieldset>
            <legend>Zeiten {frei ? "" : "(leer = wie geplant)"}</legend>
            <div className="reihe">
              <label className="feld">
                <span>Beginn{planBeginn !== undefined ? ` (Plan ${uhr(planBeginn)})` : ""}</span>
                <span className="mit-knopf">
                  <input ref={beginnRef} id="f-beginn" type="time" value={f.beginn} onChange={(e) => setze({ beginn: e.target.value })} />
                  {f.beginn && (
                    <button type="button" className="leise klein" aria-label="Beginn zurücksetzen" onClick={() => setze({ beginn: "" })}>
                      ×
                    </button>
                  )}
                </span>
              </label>
              <label className="feld">
                <span>Ende{planEnde !== undefined ? ` (Plan ${uhr(planEnde)}${planEnde > 1440 ? " +1" : ""})` : ""}</span>
                <span className="mit-knopf">
                  <input
                    ref={endeRef}
                    id="f-ende"
                    type="time"
                    value={f.ende}
                    onChange={(e) => setze({ ende: e.target.value, endeFolgetag: null })}
                  />
                  {f.ende && (
                    <button type="button" className="leise klein" aria-label="Ende zurücksetzen" onClick={() => setze({ ende: "", endeFolgetag: null })}>
                      ×
                    </button>
                  )}
                </span>
              </label>
            </div>
            {zeigeFolgetag && (
              <label className="haken">
                <input
                  id="f-folgetag"
                  type="checkbox"
                  checked={f.endeFolgetag ?? endeUeberNacht}
                  onChange={(e) => setze({ endeFolgetag: e.target.checked })}
                />
                Ende am Folgetag
              </label>
            )}
          </fieldset>

          {pausen.length > 0 && (
            <fieldset>
              <legend>Pausen</legend>
              {pausen.map((p, i) => {
                const zeile = f.pausen[i] ?? { modus: "voll" as const, minuten: "" };
                return (
                  <div className="pause" key={`${p.von}`}>
                    <span className="pause-name">
                      {zeitraum(p.von, p.bis)} <small>({p.bis - p.von} min)</small>
                    </span>
                    <span className="segment" role="group" aria-label={`Pause ${zeitraum(p.von, p.bis)}`}>
                      {MODI.map(([modus, name]) => (
                        <button
                          type="button"
                          key={modus}
                          id={`f-pause-${i}-${modus}`}
                          aria-pressed={zeile.modus === modus}
                          onClick={() => setzePause(i, { modus })}
                        >
                          {name}
                        </button>
                      ))}
                    </span>
                    {zeile.modus === "kurz" && (
                      <label className="feld schmal">
                        <span>Davon genommen (min)</span>
                        <input
                          id={`f-pause-${i}-min`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={p.bis - p.von}
                          value={zeile.minuten}
                          onChange={(e) => setzePause(i, { minuten: e.target.value })}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </fieldset>
          )}

          <fieldset>
            <legend>{frei ? "Pausen" : "Zusätzliche oder verschobene Pause"}</legend>
            {f.weitere.map((w, i) => (
              <div className="reihe" key={i}>
                <label className="feld">
                  <span>Ab</span>
                  <input id={`f-weitere-${i}-beginn`} type="time" value={w.beginn} onChange={(e) => setzeWeitere(i, { beginn: e.target.value })} />
                </label>
                <label className="feld">
                  <span>Minuten</span>
                  <input
                    id={`f-weitere-${i}-min`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={w.minuten}
                    onChange={(e) => setzeWeitere(i, { minuten: e.target.value })}
                  />
                </label>
                <button type="button" className="leise klein" aria-label="Pause entfernen" onClick={() => setze({ weitere: f.weitere.filter((_, j) => j !== i) })}>
                  ×
                </button>
              </div>
            ))}
            <button type="button" className="zweit" onClick={() => setze({ weitere: [...f.weitere, { beginn: "", minuten: "30" }] })}>
              Pause hinzufügen
            </button>
          </fieldset>

          <label className="feld">
            <span>Grund</span>
            <input id="f-grund" type="text" value={f.grund} maxLength={200} onChange={(e) => setze({ grund: e.target.value })} placeholder="z. B. OP überzogen" />
          </label>
          <div className="chips">
            {GRUENDE.map((g) => (
              <button type="button" key={g} className="chip" aria-pressed={f.grund === g} onClick={() => setze({ grund: f.grund === g ? "" : g })}>
                {g}
              </button>
            ))}
          </div>

          <label className="haken">
            <input
              id="f-nachgetragen"
              type="checkbox"
              checked={f.nachgetragenAm !== ""}
              onChange={(e) => setze({ nachgetragenAm: e.target.checked ? heute : "" })}
            />
            Schon im System nachgetragen
          </label>
        </div>

        <section className="vorschau" aria-live="polite">
          {"fehler" in auswertung ? (
            <p className="fehler">{auswertung.fehler}</p>
          ) : !abweichung ? (
            <p className="leer">Trag ein, was anders war als geplant: Ende, Beginn oder eine Pause.</p>
          ) : (
            <>
              <p className={`vorschau-zahl ${auswertung.ergebnis.ueberstunden < 0 ? "minus" : ""}`}>
                {saldo(auswertung.ergebnis.ueberstunden)} h
              </p>
              <ul className="positionen">
                {auswertung.ergebnis.positionen.map((p) => (
                  <li key={`${p.art}-${p.von}`}>
                    <span>{positionText(p)}</span>
                    <b>{saldo(p.minuten)}</b>
                  </li>
                ))}
              </ul>
              {auswertung.ergebnis.hinweise.map((h) => (
                <p className="hinweis" key={h.art}>
                  {h.text}
                </p>
              ))}
            </>
          )}
        </section>

        <footer className="blatt-fuss">
          {f.id &&
            (loeschenBestaetigen ? (
              <button type="button" className="gefahr" onClick={() => loeschen(f.id!)}>
                Wirklich löschen
              </button>
            ) : (
              <button type="button" className="leise" onClick={() => setLoeschenBestaetigen(true)}>
                Löschen
              </button>
            ))}
          <span className="abstand" />
          <button type="button" className="zweit" onClick={schliessen}>
            Abbrechen
          </button>
          <button type="submit" className="haupt" disabled={!kannSpeichern}>
            {speichert ? "Speichert…" : "Speichern"}
          </button>
        </footer>
      </form>
    </div>
  );
}
