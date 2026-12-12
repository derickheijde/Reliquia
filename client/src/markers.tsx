import type { ReactNode } from "react";
import { MARKER_NAME, type Marker, type MarkerKind } from "./game";

/** Marcadores prontos (o personalizado tem campo próprio para o nome). */
export const PRESET: MarkerKind[] = ["veneno", "bravura", "arquivo", "rascunho", "pagina", "bonus"];

export const MARKER_META: Record<MarkerKind, { color: string; short: string }> = {
  veneno: { color: "#7fd46a", short: "Veneno" },
  bravura: { color: "#f0c04a", short: "Bravura" },
  arquivo: { color: "#8fa8e0", short: "Arquivo" },
  rascunho: { color: "#f0a060", short: "Rascunho" },
  pagina: { color: "#efe6c8", short: "Página" },
  bonus: { color: "#d48be8", short: "+X/+X" },
  custom: { color: "#6fd8cc", short: "Personalizado" },
};

export const markerLabel = (m: Marker) => (m.kind === "custom" ? m.name : MARKER_NAME[m.kind]);

const PATHS: Record<MarkerKind, ReactNode> = {
  veneno: <><path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" /><circle cx="10" cy="14" r="1" /><circle cx="14" cy="14" r="1" /></>,
  bravura: <><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" /><path d="M12 8v7M9 11h6" /></>,
  arquivo: <><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10h14V9M10 13h4" /></>,
  rascunho: <><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></>,
  pagina: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>,
  bonus: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M7 12h10" /></>,
  custom: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>,
};

export function MarkerIcon({ kind, size = 16 }: { kind: MarkerKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[kind]}
    </svg>
  );
}
