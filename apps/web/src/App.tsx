import { berechneNotiz, dienstAm, STANDARD_DIENSTPLAN, type Tagesergebnis } from "@singularity/core";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Downloads } from "./claude";
import { Editor } from "./Editor";
import { csv, datumKurz, dienstzeit, heute, monatsname, positionText, saldo, textFuerSystem, uhr, type Zeile } from "./format";
import { formularAusNotiz, leeresFormular, pausenZuruecksetzen, notizAusFormular, type Formular } from "./formular";
import { claudeSpeicher, lokalerSpeicher, neueId, type GespeicherteNotiz, type Speicher } from "./speicher";

const PLAN = STANDARD_DIENSTPLAN;
const WOCHE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

type Modus = "verbinde" | "claude" | "lokal";
type Eintrag = Zeile | { readonly notiz: GespeicherteNotiz; readonly fehler: string };
interface Toast {
  readonly text: string;
  readonly rueckgaengig?: () => void;
}

function istZeile(e: Eintrag): e is Zeile {
  return "ergebnis" in e;
}

function ohneNachtrag(n: GespeicherteNotiz): GespeicherteNotiz {
  const { nachgetragenAm: _weg, ...rest } = n;
  return rest;
}

function summe(zeilen: readonly Zeile[], wert: (e: Tagesergebnis) => number): number {
  return zeilen.reduce((s, z) => s + wert(z.ergebnis), 0);
}

export function App({ startFormular }: { startFormular: Formular | null }) {
  const [speicher, setSpeicher] = useState<Speicher | null>(null);
  const [modus, setModus] = useState<Modus>(window.claude ? "verbinde" : "lokal");
  const [notizen, setNotizen] = useState<GespeicherteNotiz[]>([]);
  const [geladen, setGeladen] = useState(false);
  const [ladeHinweis, setLadeHinweis] = useState<string | null>(null);
  const [filter, setFilter] = useState<"offen" | "alle">("offen");
  const [formular, setFormular] = useState<Formular | null>(startFormular);
  const [fokus, setFokus] = useState<"beginn" | "ende" | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [downloads, setDownloads] = useState<Downloads | null>(null);
  const [nurLesen, setNurLesen] = useState(false);
  const [kopierText, setKopierText] = useState<string | null>(null);
  const tag = heute();

  // Offenes Formular überlebt ein Neuladen der Seite (z. B. nach einer neuen Version).
  const formularRef = useRef(formular);
  formularRef.current = formular;
  useEffect(() => {
    window.claude?.hot?.snapshot?.(() => ({ formular: formularRef.current }));
  }, []);

  // Speicher wählen: in Claude privat je Person, sonst nur in diesem Browser.
  useEffect(() => {
    let aktiv = true;
    const laufzeit = window.claude;
    if (!laufzeit) {
      setSpeicher(lokalerSpeicher());
      setModus("lokal");
      return;
    }
    void claudeSpeicher(laufzeit).then((s) => {
      if (!aktiv) return;
      setSpeicher(s ?? lokalerSpeicher());
      setModus(s ? "claude" : "lokal");
    });
    laufzeit
      .use("downloads")
      .then((d) => aktiv && setDownloads(d))
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  // Einmal abonnieren; nach 10 s ohne bestätigte Daten einen Hinweis zeigen.
  const anzahlRef = useRef(0);
  useEffect(() => {
    if (!speicher) return;
    const timer = setTimeout(() => {
      setLadeHinweis(
        anzahlRef.current === 0
          ? "Die Notizen können gerade nicht geladen werden."
          : "Der angezeigte Stand ist vielleicht nicht aktuell.",
      );
    }, 10_000);
    const abmelden = speicher.abonnieren(
      (l) => {
        anzahlRef.current = l.notizen.length;
        setNotizen(l.notizen);
        if (l.bestaetigt) {
          clearTimeout(timer);
          setGeladen(true);
          setLadeHinweis(null);
        }
      },
      (text) => {
        clearTimeout(timer);
        setGeladen(true);
        setLadeHinweis(text);
      },
    );
    return () => {
      clearTimeout(timer);
      abmelden();
    };
  }, [speicher]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const eintraege: Eintrag[] = useMemo(
    () =>
      notizen
        .map((notiz): Eintrag => {
          try {
            return { notiz, ergebnis: berechneNotiz(notiz, PLAN).ergebnis };
          } catch (e) {
            return { notiz, fehler: (e as Error).message };
          }
        })
        .sort(
          (a, b) =>
            b.notiz.datum.localeCompare(a.notiz.datum) ||
            (b.notiz.erstelltAm ?? "").localeCompare(a.notiz.erstelltAm ?? ""),
        ),
    [notizen],
  );
  const zeilen = eintraege.filter(istZeile);
  const offen = zeilen.filter((z) => !z.notiz.nachgetragenAm);
  const sichtbar = eintraege.filter((e) => filter === "alle" || !e.notiz.nachgetragenAm);
  const monate = [...new Set(sichtbar.map((e) => e.notiz.datum.slice(0, 7)))];

  const heuteDienst = dienstAm(PLAN, tag);
  const heuteNotiz = notizen.find((n) => n.datum === tag);
  const bereit = speicher !== null && !nurLesen;

  const zeigeToast = (text: string, rueckgaengig?: () => void) =>
    setToast(rueckgaengig ? { text, rueckgaengig } : { text });

  const oeffneNotiz = (n: GespeicherteNotiz, f?: Formular, fokusFeld: "beginn" | "ende" | null = null) => {
    setFokus(fokusFeld);
    setFormular(f ?? formularAusNotiz(n, PLAN));
  };

  const neueNotiz = (datum: string, art: "ende" | "pause" | "frei" | null) => {
    const vorhanden = notizen.find((n) => n.datum === datum);
    if (vorhanden) {
      const f = formularAusNotiz(vorhanden, PLAN);
      oeffneNotiz(vorhanden, art === "pause" ? { ...f, pausen: f.pausen.map(() => ({ modus: "aus", minuten: "" })) } : f, art === "ende" ? "ende" : null);
      return;
    }
    let f = leeresFormular(datum, PLAN);
    if (art === "pause") f = pausenZuruecksetzen(f, PLAN, "aus");
    if (art === "frei") f = { ...f, dienst: "FREI", pausen: [] };
    setFokus(art === "ende" ? "ende" : art === "frei" ? "beginn" : null);
    setFormular(f);
  };

  /** Neue Notiz für einen anderen Tag: heute, oder gestern, wenn es für heute schon eine gibt. */
  const neuerTag = () => {
    const gestern = new Date();
    gestern.setDate(gestern.getDate() - 1);
    const datum = heuteNotiz ? heute(gestern) : tag;
    setFokus(null);
    setFormular(leeresFormular(datum, PLAN));
  };

  const fehlerBehandeln = (e: unknown) => {
    const text = (e as Error).message || "Speichern fehlgeschlagen.";
    if (text.includes("nicht erlaubt")) setNurLesen(true);
    zeigeToast(text);
  };

  const speichern = async (f: Formular) => {
    if (!speicher) return;
    try {
      const notiz = notizAusFormular(f, f.id ?? neueId(), new Date().toISOString());
      await speicher.speichern(notiz);
      setFormular(null);
      zeigeToast(f.id ? "Änderung gespeichert" : "Notiz gespeichert");
    } catch (e) {
      fehlerBehandeln(e);
    }
  };

  const loeschen = async (id: string) => {
    if (!speicher) return;
    const alt = notizen.find((n) => n.id === id);
    try {
      await speicher.loeschen(id);
      setFormular(null);
      zeigeToast("Notiz gelöscht", alt ? () => void speicher.speichern(alt).catch(fehlerBehandeln) : undefined);
    } catch (e) {
      fehlerBehandeln(e);
    }
  };

  const umschalten = async (n: GespeicherteNotiz) => {
    if (!speicher) return;
    const jetzt = new Date().toISOString();
    const neu = n.nachgetragenAm ? { ...ohneNachtrag(n), geaendertAm: jetzt } : { ...n, nachgetragenAm: tag, geaendertAm: jetzt };
    try {
      await speicher.speichern(neu);
      zeigeToast(
        neu.nachgetragenAm ? `${datumKurz(n.datum)} als nachgetragen markiert` : `${datumKurz(n.datum)} wieder offen`,
        () => void speicher.speichern(n).catch(fehlerBehandeln),
      );
    } catch (e) {
      fehlerBehandeln(e);
    }
  };

  const kopieren = async () => {
    const text = textFuerSystem(sichtbar.filter(istZeile).slice().reverse());
    try {
      await navigator.clipboard.writeText(text);
      zeigeToast("Liste kopiert");
    } catch {
      setKopierText(text);
    }
  };

  const csvSichern = async () => {
    if (!downloads) return;
    try {
      await downloads.save({ filename: `ueberstunden-${tag}.csv`, data: csv(zeilen.slice().reverse()) });
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "declined") zeigeToast("Die Datei konnte hier nicht gespeichert werden.");
    }
  };

  const ausgefallen = summe(offen, (e) => e.pauseAusgefallen);
  const tageMitPause = offen.filter((z) => z.ergebnis.pauseAusgefallen > 0).length;

  return (
    <>
      <section className="band">
        <div className="band-inhalt">
          <p className="etikett">Noch im System nachzutragen</p>
          <p className="gross" id="offen-summe">
            {saldo(summe(offen, (e) => e.ueberstunden))} h
          </p>
          <p className="unter">
            {offen.length === 0
              ? geladen || notizen.length > 0
                ? "Alles nachgetragen."
                : "Noch keine Notizen."
              : `${offen.length} ${offen.length === 1 ? "Tag" : "Tage"}` +
                (ausgefallen > 0 ? ` · davon ${saldo(ausgefallen).replace("+", "")} h ausgefallene Pause an ${tageMitPause} ${tageMitPause === 1 ? "Tag" : "Tagen"}` : "")}
          </p>

          <div className="heute">
            <p>
              Heute, {datumKurz(tag)} ·{" "}
              {heuteDienst.segmente.length === 0 ? "dienstfrei" : `${heuteDienst.kuerzel} ${dienstzeit(heuteDienst)}`}
              {heuteNotiz ? " · Notiz vorhanden" : ""}
            </p>
            <div className="knoepfe">
              {heuteDienst.segmente.length === 0 ? (
                <button className="hell" disabled={!bereit} onClick={() => neueNotiz(tag, "frei")}>
                  Eingesprungen
                </button>
              ) : (
                <>
                  <button className="hell" id="schnell-ende" disabled={!bereit} onClick={() => neueNotiz(tag, "ende")}>
                    Länger geblieben
                  </button>
                  <button className="hell" id="schnell-pause" disabled={!bereit} onClick={() => neueNotiz(tag, "pause")}>
                    Pause ausgefallen
                  </button>
                </>
              )}
              <button className="umriss" id="neu" disabled={!bereit} onClick={() => neuerTag()}>
                Anderer Tag
              </button>
            </div>
          </div>
        </div>
      </section>

      <main className="liste">
        {modus === "verbinde" && <p className="status">Verbinde mit dem Speicher…</p>}
        {modus === "lokal" && (
          <p className="status warnung">Nur in diesem Browser gespeichert. In Claude geöffnet sind die Notizen auf allen Geräten gleich.</p>
        )}
        {ladeHinweis && <p className="status warnung">{ladeHinweis}</p>}
        {nurLesen && <p className="status warnung">Du kannst diese Notizen nur ansehen.</p>}

        <div className="werkzeuge">
          <span className="segment" role="group" aria-label="Filter">
            <button id="filter-offen" aria-pressed={filter === "offen"} onClick={() => setFilter("offen")}>
              Offen ({eintraege.filter((e) => !e.notiz.nachgetragenAm).length})
            </button>
            <button id="filter-alle" aria-pressed={filter === "alle"} onClick={() => setFilter("alle")}>
              Alle ({eintraege.length})
            </button>
          </span>
          <span className="abstand" />
          <button className="zweit" id="kopieren" disabled={sichtbar.length === 0} onClick={() => void kopieren()}>
            Kopieren
          </button>
          {downloads && (
            <button className="zweit" id="csv" disabled={zeilen.length === 0} onClick={() => void csvSichern()}>
              CSV
            </button>
          )}
        </div>

        {sichtbar.length === 0 && (
          <div className="leer-zustand">
            {eintraege.length === 0 ? (
              <>
                <p className="leer-titel">Noch keine Notizen</p>
                <p>
                  Wenn ein Dienst anders lief als geplant, tipp oben auf „Länger geblieben“ oder „Pause ausgefallen“. Die App rechnet
                  die Minuten gegen deinen Dienstplan aus.
                </p>
              </>
            ) : (
              <p className="leer-titel">Alles nachgetragen.</p>
            )}
          </div>
        )}

        {monate.map((monat) => {
          const imMonat = sichtbar.filter((e) => e.notiz.datum.startsWith(monat));
          return (
            <section className="monat" key={monat}>
              <h2>
                <span>{monatsname(monat)}</span>
                <span>{saldo(summe(imMonat.filter(istZeile), (e) => e.ueberstunden))} h</span>
              </h2>
              <ul>
                {imMonat.map((e) => (
                  <li key={e.notiz.id} className={`zeile ${e.notiz.nachgetragenAm ? "erledigt" : ""}`}>
                    <label className="abhaken" title="Im System nachgetragen">
                      <input
                        type="checkbox"
                        id={`erledigt-${e.notiz.id}`}
                        checked={Boolean(e.notiz.nachgetragenAm)}
                        disabled={!bereit || !geladen}
                        onChange={() => void umschalten(e.notiz)}
                        aria-label={`${datumKurz(e.notiz.datum)} im System nachgetragen`}
                      />
                    </label>
                    <button className="zeile-inhalt" onClick={() => bereit && oeffneNotiz(e.notiz)} disabled={!bereit}>
                      <span className="zeile-kopf">
                        <span className="datum">
                          {datumKurz(e.notiz.datum)} <small>{istZeile(e) ? e.ergebnis.dienst.kuerzel : e.notiz.dienst ?? ""}</small>
                        </span>
                        {istZeile(e) && (
                          <span className={`saldo ${e.ergebnis.ueberstunden < 0 ? "minus" : ""}`}>{saldo(e.ergebnis.ueberstunden)}</span>
                        )}
                      </span>
                      {istZeile(e) ? (
                        <>
                          {e.ergebnis.positionen.map((p) => (
                            <span className="position" key={`${p.art}-${p.von}`}>
                              <span>{positionText(p)}</span>
                              <span>{saldo(p.minuten)}</span>
                            </span>
                          ))}
                          {e.ergebnis.hinweise.map((h) => (
                            <span className="hinweis" key={h.art}>
                              {h.text}
                            </span>
                          ))}
                        </>
                      ) : (
                        <span className="hinweis">Kann nicht berechnet werden: {e.fehler}</span>
                      )}
                      {e.notiz.grund && <span className="grund">{e.notiz.grund}</span>}
                      {e.notiz.nachgetragenAm && <span className="erledigt-am">nachgetragen am {datumKurz(e.notiz.nachgetragenAm)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>

      <footer className="fuss">
        <h2>Dein Dienstplan</h2>
        <ul className="plan">
          {PLAN.vorlagen.map((v) => {
            const tage = WOCHE.filter((_, i) => PLAN.wochenplan[(i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7] === v.kuerzel);
            const pausen = v.segmente.filter((s) => s.art === "PAUSE").reduce((s, p) => s + p.bis - p.von, 0);
            const arbeit = v.segmente.filter((s) => s.art === "ARBEIT").reduce((s, p) => s + p.bis - p.von, 0);
            const bereitschaft = v.segmente.find((s) => s.art === "BEREITSCHAFT");
            return (
              <li key={v.kuerzel}>
                <b>{v.kuerzel}</b>
                <span>
                  {v.name}
                  {tage.length > 0 ? ` (${tage.join(", ")})` : " (nach Plan)"}
                </span>
                <span>
                  {dienstzeit(v)} · {pausen} min Pause · {saldo(arbeit).replace("+", "")} h
                  {bereitschaft ? ` · Bereitschaft ab ${uhr(bereitschaft.von)}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <p>
          {modus === "claude"
            ? "Deine Notizen liegen privat in Claude: Nur du siehst sie, auf jedem Gerät, auf dem du angemeldet bist."
            : "Notizen liegen nur in diesem Browser."}{" "}
          Hinweise zum Arbeitszeitgesetz dienen nur zur Orientierung.
        </p>
      </footer>

      {formular && (
        <Editor
          f={formular}
          plan={PLAN}
          fokus={fokus}
          nurLesen={!bereit}
          heute={tag}
          vorhandene={(datum, ohneId) => notizen.find((n) => n.datum === datum && n.id !== ohneId)}
          aendern={setFormular}
          speichern={speichern}
          loeschen={(id) => void loeschen(id)}
          oeffnen={(n) => oeffneNotiz(n)}
          schliessen={() => setFormular(null)}
        />
      )}

      {kopierText !== null && (
        <div className="ueberlagerung" onMouseDown={(e) => e.target === e.currentTarget && setKopierText(null)}>
          <div className="blatt klein-blatt" role="dialog" aria-labelledby="kopier-titel">
            <header className="blatt-kopf">
              <h2 id="kopier-titel">Zum Kopieren</h2>
              <button className="leise" onClick={() => setKopierText(null)}>
                Schließen
              </button>
            </header>
            <div className="blatt-inhalt">
              <textarea id="kopier-text" readOnly value={kopierText} rows={12} onFocus={(e) => e.currentTarget.select()} />
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.rueckgaengig && (
            <button
              onClick={() => {
                toast.rueckgaengig?.();
                setToast(null);
              }}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </>
  );
}
