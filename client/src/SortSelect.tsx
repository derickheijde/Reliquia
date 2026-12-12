import { SORT_LABEL, type SortMode } from "./cards";

export default function SortSelect({ value, onChange, label = "Ordenar" }: { value: SortMode; onChange: (m: SortMode) => void; label?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as SortMode)} aria-label={label}>
      {(Object.keys(SORT_LABEL) as SortMode[]).map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
    </select>
  );
}
