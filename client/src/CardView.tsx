import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { CAT, DIR_ANGLE, isUnitLike, type Card, type Dir } from "./cards";

/** Seta de direção usada nas fichas do tabuleiro (não faz parte do desenho da carta). */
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

/*
 * Desenho da carta, medido nos layouts do Photoshop (800x1169 + borda de 15 px = 830x1199).
 * Tudo abaixo está em unidades dessa tela; o texto e a imagem é que se ajustam às caixas.
 */
const EDITION = "Relíquia | 1ª Edição";
const CX = 415, CY = 665, R = 220; // centro da estrela de setas
const wedge = (d: Dir) => {
  const a = DIR_ANGLE[d];
  const pt = (deg: number) => { const r = (deg * Math.PI) / 180; return `${(CX + R * Math.sin(r)).toFixed(1)},${(CY - R * Math.cos(r)).toFixed(1)}`; };
  return `${CX},${CY} ${pt(a - 22.5)} ${pt(a + 22.5)}`;
};
/** Realce das bordas das caixas (cores medidas nas cartas de exemplo): 1 linha clara e 3 que escurecem para baixo. */
const BEVEL: Record<Card["category"], [string, string, string, string]> = {
  unit: ["#95707f", "#6e3a4f", "#40001a", "#2f0013"],
  protagonist: ["#afa1b1", "#927e94", "#6d5570", "#503e51"],
  ability: ["#7090b1", "#3a6794", "#003770", "#002852"],
  relic: ["#8c8c71", "#61613c", "#303002", "#232301"],
  field: ["#737373", "#3f3f3f", "#060606", "#040404"],
};
const BEVEL_Y = [15, 80, 600, 725, 1179];
// placa em forma de estrela de 8 pontas (quadrado + losango) atrás da estrela de setas
const PLATE = [[0, -60], [18, -42], [42, -42], [42, -18], [60, 0], [42, 18], [42, 42], [18, 42], [0, 60], [-18, 42], [-42, 42], [-42, 18], [-60, 0], [-42, -18], [-42, -42], [-18, -42]]
  .map(([x, y]) => `${CX + x},${CY + y}`).join(" ");
/** Facetas escuras de cada ponta da estrela, que recebem o azul (medidas no desenho do layout). */
const KITES: Record<Dir, string> = {"N": "416,634 415,635 415,660 416,661 423,646 421,641", "NW": "392,640 391,641 412,661 413,660 407,646 400,642 396,642", "NE": "438,640 418,660 419,662 424,661 436,655 438,645 439,644 439,641", "W": "382,663 383,664 410,664 411,663 396,656 392,657", "E": "417,665 431,672 436,672 438,670 442,669 448,665 447,664 418,664", "SW": "411,666 406,667 396,672 394,674 392,683 390,686 391,688 412,667", "SE": "417,667 416,670 422,683 428,686 436,688 437,687 436,685", "S": "413,668 410,673 406,684 413,697 414,696 414,669"};
const ICON = { melee: { w: 91, h: 95 }, ranged: { w: 95, h: 95 } } as const;
const FX_SIZE = 25; // tamanho do texto de efeito no layout
const fxSize = (k: number) => `calc(var(--u) * ${(FX_SIZE * k).toFixed(2)})`;

/** Diminui a fonte até o texto caber na largura da caixa. */
function fitText(el: SVGTextElement, base: number, max: number) {
  el.setAttribute("font-size", String(base));
  const w = el.getComputedTextLength();
  if (w > max) el.setAttribute("font-size", String(Math.max(base * (max / w) * 0.98, base * 0.35)));
}

/** Textos entre parênteses (lembretes de regra) saem em itálico, como no layout. */
function renderEffect(text: string): ReactNode[] {
  return text.split(/(\([^()]*\))/).map((part, i) => (part.startsWith("(") && part.endsWith(")") ? <i key={i}>{part}</i> : part));
}

function FieldArrow({ x, up, on }: { x: number; up: boolean; on: boolean }) {
  const s = up ? 1 : -1;
  const d = `M${x},${CY - 36 * s} L${x + 30},${CY - 2 * s} H${x + 12} V${CY + 36 * s} H${x - 12} V${CY - 2 * s} H${x - 30} Z`;
  return <path d={d} fill="#ecebf0" stroke="#1a1a1a" strokeWidth="3" strokeLinejoin="round" opacity={on ? 0.95 : 0.2} />;
}

export default function CardView({ card, imageSrc, token }: { card: Card; imageSrc?: string; token?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const m = CAT[card.category];
  const src = imageSrc ?? card.imageUrl;
  const unit = isUnitLike(card);
  const name = card.name || "Sem nome";
  const nameRef = useRef<SVGTextElement>(null);
  const atkRef = useRef<SVGTextElement>(null);
  const hpRef = useRef<SVGTextElement>(null);
  const fxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const fit = () => {
      if (nameRef.current) fitText(nameRef.current, 40, 770);
      if (atkRef.current) fitText(atkRef.current, 93, 84);
      if (hpRef.current) fitText(hpRef.current, 93, 84);
      const el = fxRef.current;
      if (!el) return;
      el.style.fontSize = fxSize(1);
      if (el.scrollHeight <= el.clientHeight + 1) return;
      let lo = 0.3, hi = 1;
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = fxSize(mid);
        if (el.scrollHeight <= el.clientHeight + 1) lo = mid; else hi = mid;
      }
      el.style.fontSize = fxSize(lo);
    };
    fit();
    document.fonts?.ready.then(fit);
  }, [name, card.effect, card.attack, card.health, unit]);

  const icon = unit && card.range ? ICON[card.range] : null;
  const label = `${token ? "Ficha de " : ""}${m.label}: ${name}${card.subtypes?.length ? ` (${card.subtypes.join(", ")})` : ""}`;
  return (
    <div className="cw">
      <article className="rcard" role="img" aria-label={label}>
        <svg className="rc-svg" viewBox="0 0 830 1199" aria-hidden="true">
          <defs>
            <clipPath id={`${uid}a`}>{(card.attackArrows ?? []).map((d) => <polygon key={d} points={wedge(d)} />)}</clipPath>
            <linearGradient id={`${uid}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3344ff" /><stop offset=".55" stopColor="#0a0ad6" /><stop offset="1" stopColor="#00007a" /></linearGradient>
            <linearGradient id={`${uid}n`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#b1b0bb" /></linearGradient>
            <filter id={`${uid}s`} x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.6" floodColor="#000" floodOpacity=".75" /></filter>
          </defs>
          <image href={`/cards/frame-${card.category}.webp`} width="830" height="1199" />
          {src && <image href={src} x="20" y="85" width="790" height="515" preserveAspectRatio="xMidYMid slice" />}
          {BEVEL_Y.map((y) => BEVEL[card.category].map((c, i) => <rect key={`${y}-${i}`} x={y === 15 || y === 1179 ? 15 : 20} y={y + i} width={y === 15 || y === 1179 ? 800 : 790} height="1" fill={c} />))}
          <polygon points={PLATE} fill="rgba(0,0,0,.38)" stroke="rgba(255,255,255,.16)" strokeWidth="1.5" />
          <image href="/cards/star-base.png" x="315" y="565" width="200" height="200" opacity=".9" filter={`url(#${uid}s)`} />
          {unit && (
            <>
              {(card.placeArrows ?? []).map((d) => <polygon key={d} points={KITES[d]} fill={`url(#${uid}b)`} stroke="#00004a" strokeWidth="1.2" strokeLinejoin="round" />)}
              <g filter={`url(#${uid}s)`}><image href="/cards/star-atk.png" x="315" y="565" width="200" height="200" clipPath={`url(#${uid}a)`} /></g>
              {icon && card.range && <image href={`/cards/icon-${card.range}.png`} x={618 - icon.w / 2} y={666 - icon.h / 2} width={icon.w} height={icon.h} filter={`url(#${uid}s)`} />}
            </>
          )}
          {card.category === "field" && (
            <>
              <g filter={`url(#${uid}s)`}><FieldArrow x={150} up on={!!card.arrows?.up} /></g>
              <g filter={`url(#${uid}s)`}><FieldArrow x={275} up={false} on={!!card.arrows?.down} /></g>
            </>
          )}
          <text ref={nameRef} x="26" y="63" fontSize="40" className="rc-name">{name}</text>
          {unit && (
            <>
              <text ref={atkRef} x="77" y="702" fontSize="93" textAnchor="middle" className="rc-num" style={{ fill: `url(#${uid}n)`, textShadow: "none" }} filter={`url(#${uid}s)`}>{card.attack ?? 0}</text>
              <text ref={hpRef} x="286" y="702" fontSize="93" textAnchor="middle" className="rc-num" style={{ fill: `url(#${uid}n)`, textShadow: "none" }} filter={`url(#${uid}s)`}>{card.health ?? 0}</text>
            </>
          )}
          {token && <text x="415" y="395" textAnchor="middle" transform="rotate(-24 415 395)" className="rc-token">FICHA</text>}
          <text x="25" y="1170" className="rc-foot">{EDITION}</text>
          <text x="805" y="1170" textAnchor="end" className="rc-foot">{card.serial.replace(/-/g, "_")}</text>
        </svg>
        <div className="rc-fx" ref={fxRef}>{renderEffect(card.effect)}</div>
      </article>
    </div>
  );
}
