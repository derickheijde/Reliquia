import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { CAT, DIR_ANGLE, RANGE, isUnitLike, type Card, type Dir } from "./cards";

export function Compass({ attack = [], place = [], size = 64 }: { attack?: Dir[]; place?: Dir[]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {(Object.keys(DIR_ANGLE) as Dir[]).map((d) => {
        const a = attack.includes(d), p = place.includes(d);
        const arrow = (stroke: string, w: number) => (
          <g transform={`rotate(${DIR_ANGLE[d]} 50 50)`} stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M50 40V10M41 22L50 9L59 22" />
          </g>
        );
        return (
          <g key={d}>
            {p && arrow("#7cc6ee", 10)}
            {a && arrow("#e0524a", 4.5)}
            {!a && !p && arrow("rgba(255,255,255,.25)", 4.5)}
          </g>
        );
      })}
      <circle cx="50" cy="50" r="5" fill="#d9a94e" />
    </svg>
  );
}

function RangeIcon({ range }: { range: "melee" | "ranged" }) {
  return (
    <span className="rng" title={RANGE[range]} role="img" aria-label={RANGE[range]}>
      {range === "ranged" ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="6.5" />
          <path d="M12 2v6M12 16v6M2 12h6M16 12h6" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <rect x="4" y="7" width="16" height="13" rx="4.5" fill="currentColor" />
          <path d="M8.3 7v6M12 7v6M15.7 7v6M7 16.5h9.5" stroke="var(--c)" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </svg>
      )}
    </span>
  );
}

function FieldArrows({ up, down }: { up: boolean; down: boolean }) {
  const col = (on: boolean) => (on ? "#ffe9a8" : "rgba(255,255,255,.25)");
  return (
    <svg width="34" height="64" viewBox="0 0 34 64" aria-hidden="true">
      <g fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <g stroke={col(up)}><path d="M17 28V6M8 15L17 5L26 15" /></g>
        <g stroke={col(down)}><path d="M17 36V58M8 49L17 59L26 49" /></g>
      </g>
    </svg>
  );
}

/** Nome em uma linha só: a fonte diminui até caber na caixa, que tem sempre a mesma altura. */
function FitName({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "7.5cqw";
      const r = el.scrollWidth > el.clientWidth ? el.clientWidth / el.scrollWidth : 1;
      el.style.fontSize = `${7.5 * Math.max(r * 0.97, 0.35)}cqw`;
    };
    fit();
    document.fonts?.ready.then(fit);
  }, [text]);
  return <h3 ref={ref}>{text}</h3>;
}

export default function CardView({ card, imageSrc }: { card: Card; imageSrc?: string }) {
  const m = CAT[card.category];
  const src = imageSrc ?? card.imageUrl;
  return (
    <div className="cw">
      <article className="card" style={{ "--c": m.color, "--ink": m.ink } as CSSProperties}>
        <header>
          <FitName text={card.name || "Sem nome"} />
          <span className="serial">{card.serial}</span>
        </header>
        <div className="art">
          {src ? <img src={src} alt="" /> : <div className="noimg">Sem imagem</div>}
          {isUnitLike(card) && (
            <div className="cmp"><Compass attack={card.attackArrows} place={card.placeArrows} size={58} /></div>
          )}
          {card.category === "field" && (
            <div className="cmp"><FieldArrows up={!!card.arrows?.up} down={!!card.arrows?.down} /></div>
          )}
        </div>
        <div className="kind">
          <span className="kt" title={card.subtypes?.length ? `${m.label} — ${card.subtypes.join(", ")}` : m.label}>{m.label}{card.subtypes?.length ? ` — ${card.subtypes.join(", ")}` : ""}</span>
          {isUnitLike(card) && card.range && <RangeIcon range={card.range} />}
        </div>
        <p className="fx">{card.effect}</p>
        {isUnitLike(card) && (
          <footer>
            <span className="atk" title="Ataque">{card.attack ?? 0}</span>
            <span className="hp" title="Saúde">{card.health ?? 0}</span>
          </footer>
        )}
      </article>
    </div>
  );
}
