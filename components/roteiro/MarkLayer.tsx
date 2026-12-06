import React from 'react';
import { arrowHeadPoints, pairPoints, PAINT_OPACITY, type Mark } from '../../utils/roteiro';

// Desenha as marcações de um item por cima da foto (item 6.26). SVG no tamanho em pixels da
// foto (viewBox), esticado sobre ela: a marca acompanha qualquer zoom/tela. Cada traço sai duas
// vezes — contorno branco por baixo e a cor por cima — para aparecer em osso claro ou escuro.
// Usado no editor (Fase 2) e no estudo/flashcard (Fase 3).

interface Props {
  marks: Mark[];
  width: number; // pixels da foto
  height: number;
  selectedId?: string | null;
  onMarkPointerDown?: (mark: Mark, event: React.PointerEvent) => void;
  className?: string;
}

const toPx = (mark: Mark, width: number, height: number) =>
  pairPoints(mark.points).map((p) => ({ x: p.x * width, y: p.y * height }));

const pathOf = (pts: { x: number; y: number }[]) =>
  pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

const markShape = (mark: Mark, width: number, height: number): { d: string; head?: string; fill?: boolean } => {
  const pts = toPx(mark, width, height);
  const stroke = Math.max(1.5, mark.width * width);
  switch (mark.kind) {
    case 'arrow': {
      const [tail, tip] = pts;
      const head = arrowHeadPoints(tail, tip, stroke);
      // A haste termina na base da ponta, para a ponta ficar afiada.
      const base = { x: (head[1].x + head[2].x) / 2, y: (head[1].y + head[2].y) / 2 };
      return { d: pathOf([tail, base]), head: head.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') };
    }
    case 'curve': {
      const [a, c, b] = pts;
      return { d: `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}` };
    }
    case 'circle': {
      const [c, edge] = pts;
      const r = Math.hypot(edge.x - c.x, edge.y - c.y);
      return { d: `M${c.x - r},${c.y} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0` };
    }
    default:
      return { d: pathOf(pts) };
  }
};

const MarkLayer: React.FC<Props> = ({ marks, width, height, selectedId, onMarkPointerDown, className }) => (
  <svg
    viewBox={`0 0 ${width} ${height}`}
    preserveAspectRatio="none"
    className={className ?? 'absolute inset-0 w-full h-full'}
    style={{ pointerEvents: onMarkPointerDown ? 'auto' : 'none' }}
  >
    {marks.map((mark) => {
      const { d, head } = markShape(mark, width, height);
      const stroke = Math.max(1.5, mark.width * width);
      const dash = mark.dashed ? `${stroke * 3} ${stroke * 2}` : undefined;
      const isPaint = mark.kind === 'paint';
      const selected = mark.id === selectedId;
      return (
        <g
          key={mark.id}
          onPointerDown={onMarkPointerDown ? (e) => onMarkPointerDown(mark, e) : undefined}
          style={{ cursor: onMarkPointerDown ? 'pointer' : undefined }}
        >
          {/* Área de clique mais larga que o traço, para selecionar no dedo. */}
          {onMarkPointerDown && <path d={d} stroke="transparent" strokeWidth={stroke + 24} fill="none" />}
          {isPaint ? (
            <path d={d} stroke={mark.color} strokeOpacity={PAINT_OPACITY} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : (
            <>
              <path d={d} stroke="#ffffff" strokeWidth={stroke + Math.max(2, stroke * 0.6)} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={dash} />
              {head && <polygon points={head} fill="#ffffff" stroke="#ffffff" strokeWidth={Math.max(2, stroke * 0.6)} strokeLinejoin="round" />}
              <path d={d} stroke={mark.color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={dash} />
              {head && <polygon points={head} fill={mark.color} />}
            </>
          )}
          {selected && (
            <path d={d} stroke="#38bdf8" strokeWidth={Math.max(1, stroke * 0.25)} strokeDasharray="6 4" fill="none" />
          )}
        </g>
      );
    })}
  </svg>
);

export default MarkLayer;
