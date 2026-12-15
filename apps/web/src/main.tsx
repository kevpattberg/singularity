import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import type { Formular } from "./formular";
import "./styles.css";

function gespeichertesFormular(daten: unknown): Formular | null {
  const f = (daten as { formular?: unknown } | null)?.formular as Partial<Formular> | null | undefined;
  return f && typeof f.datum === "string" && Array.isArray(f.pausen) && Array.isArray(f.weitere) ? (f as Formular) : null;
}

function starte(daten: unknown) {
  const ziel = document.getElementById("app");
  if (!ziel) return;
  createRoot(ziel).render(
    <StrictMode>
      <App startFormular={gespeichertesFormular(daten)} />
    </StrictMode>,
  );
}

const hot = window.claude?.hot;
if (hot?.ready) hot.ready(starte);
else starte(hot?.data ?? {});
