import { useEffect } from "react";
import CardView from "./CardView";
import type { Card } from "./cards";

export default function CardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={card.name}>
      <div className="big" onClick={(e) => e.stopPropagation()}>
        <CardView card={card} />
        <button className="btn" onClick={onClose}>Fechar</button>
      </div>
    </div>
  );
}
