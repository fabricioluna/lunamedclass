import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight, Minus, Spline, Circle, Paintbrush, MousePointer2, Undo2, Trash2, Check, X,
} from 'lucide-react';
import MarkLayer from '../../components/roteiro/MarkLayer';
import {
  DEFAULT_MARK_WIDTH, MARK_COLORS, flattenPoints, newId, pairPoints, simplifyStroke, withoutUndefined,
  type Mark, type MarkKind,
} from '../../utils/roteiro';
import { isTextEntryTarget } from '../../utils/keyboard';

// Editor de marcações sobre uma foto do roteiro (item 6.26, Fase 2). Nada é gravado na imagem:
// o resultado é a lista de marcas (coordenadas 0–1), salva no item. Funciona com mouse, toque
// e caneta (Pointer Events).

type Tool = 'select' | MarkKind;
type Pt = { x: number; y: number };

const TOOLS: { id: Tool; label: string; icon: React.ReactNode }[] = [
  { id: 'arrow', label: 'Seta', icon: <ArrowUpRight size={18} /> },
  { id: 'line', label: 'Reta', icon: <Minus size={18} /> },
  { id: 'curve', label: 'Curva', icon: <Spline size={18} /> },
  { id: 'circle', label: 'Círculo', icon: <Circle size={18} /> },
  { id: 'paint', label: 'Pintar área', icon: <Paintbrush size={18} /> },
  { id: 'select', label: 'Selecionar e ajustar', icon: <MousePointer2 size={18} /> },
];

const PAINT_WIDTH_DEFAULT = 0.03;
const MIN_DRAG = 0.008; // arrasto menor que isso é clique, não marca

interface Props {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  initialMarks: Mark[];
  title?: string;
  onSave: (marks: Mark[]) => void;
  onClose: () => void;
}

const MarkEditor: React.FC<Props> = ({ imageUrl, imageWidth, imageHeight, initialMarks, title, onSave, onClose }) => {
  const [marks, setMarks] = useState<Mark[]>(initialMarks);
  const [history, setHistory] = useState<Mark[][]>([]);
  const [tool, setTool] = useState<Tool>('arrow');
  const [color, setColor] = useState(MARK_COLORS[0]);
  const [lineWidth, setLineWidth] = useState(DEFAULT_MARK_WIDTH);
  const [paintWidth, setPaintWidth] = useState(PAINT_WIDTH_DEFAULT);
  const [dashed, setDashed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Mark | null>(null);

  const svgRef = useRef<HTMLDivElement>(null);
  // Largura da foto na tela: as alças de ajuste têm tamanho de dedo (~14 px na tela), não
  // proporcional à foto — numa foto de 1600 px mostrada em 360 px elas sumiriam.
  const [displayWidth, setDisplayWidth] = useState(0);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setDisplayWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const screenToImage = displayWidth > 0 ? imageWidth / displayWidth : 1;
  const dragRef = useRef<
    | { type: 'draw'; start: Pt; stroke: Pt[] }
    | { type: 'handle'; markId: string; index: number; before: Mark[] }
    | null
  >(null);

  const commit = useCallback((next: Mark[]) => {
    setHistory((h) => [...h.slice(-49), marks]);
    setMarks(next);
  }, [marks]);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      setMarks(h[h.length - 1]);
      setSelectedId(null);
      return h.slice(0, -1);
    });
  }, []);

  const removeSelected = useCallback(() => {
    if (!selectedId) return;
    commit(marks.filter((m) => m.id !== selectedId));
    setSelectedId(null);
  }, [selectedId, marks, commit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTextEntryTarget(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (selectedId) { e.preventDefault(); removeSelected(); } }
      else if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, removeSelected, selectedId]);

  const toNorm = (e: React.PointerEvent): Pt => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const buildMark = (kind: MarkKind, start: Pt, end: Pt, stroke: Pt[], id = 'draft'): Mark => {
    // Sem a chave quando não é tracejado: o Firestore recusa campo com valor undefined.
    const base = { id, kind, color, ...(kind !== 'paint' && dashed ? { dashed: true } : {}) };
    if (kind === 'paint') return { ...base, points: flattenPoints(simplifyStroke(stroke)), width: paintWidth };
    if (kind === 'curve') {
      // Nasce reta, com o ponto de controle no meio: o aluno curva arrastando a alça.
      const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      return { ...base, points: flattenPoints([start, mid, end]), width: lineWidth };
    }
    return { ...base, points: flattenPoints([start, end]), width: lineWidth };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool === 'select') {
      setSelectedId(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toNorm(e);
    dragRef.current = { type: 'draw', start: p, stroke: [p] };
    setDraft(buildMark(tool, p, p, [p]));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const p = toNorm(e);
    if (drag.type === 'draw' && tool !== 'select') {
      drag.stroke.push(p);
      setDraft(buildMark(tool, drag.start, p, drag.stroke));
    } else if (drag.type === 'handle') {
      setMarks((current) => current.map((m) => {
        if (m.id !== drag.markId) return m;
        const pts = pairPoints(m.points);
        pts[drag.index] = p;
        return { ...m, points: flattenPoints(pts) };
      }));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.type === 'handle') {
      setHistory((h) => [...h.slice(-49), drag.before]);
      return;
    }
    setDraft(null);
    if (tool === 'select') return;
    const end = toNorm(e);
    const moved = Math.hypot(end.x - drag.start.x, end.y - drag.start.y) >= MIN_DRAG;
    if (!moved && tool !== 'paint') return;
    const mark = buildMark(tool, drag.start, end, drag.stroke, newId());
    commit([...marks, mark]);
    if (tool === 'curve') {
      // Curva recém-criada já vem selecionada, com a alça do meio para dobrar.
      setTool('select');
      setSelectedId(mark.id);
    }
  };

  const onMarkPointerDown = (mark: Mark, e: React.PointerEvent) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    setSelectedId(mark.id);
  };

  const onHandlePointerDown = (markId: string, index: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = { type: 'handle', markId, index, before: marks };
  };

  const selected = marks.find((m) => m.id === selectedId) ?? null;
  const shown = draft ? [...marks, draft] : marks;

  const updateSelected = (patch: Partial<Mark>) => {
    if (!selected) return;
    commit(marks.map((m) => (m.id === selected.id ? withoutUndefined({ ...m, ...patch }) : m)));
  };

  const currentWidth = selected ? selected.width : tool === 'paint' ? paintWidth : lineWidth;
  const isPaintContext = selected ? selected.kind === 'paint' : tool === 'paint';
  const setWidth = (value: number) => {
    if (selected) updateSelected({ width: value });
    else if (tool === 'paint') setPaintWidth(value);
    else setLineWidth(value);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1220]/95 flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 text-white">
        <p className="font-black uppercase tracking-tight text-sm truncate">{title || 'Marcar a imagem'}</p>
        <div className="flex gap-2 shrink-0">
          <button onClick={onClose} className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-black uppercase tracking-widest text-white/70 hover:bg-white/10">
            <X size={16} /> Cancelar
          </button>
          <button onClick={() => onSave(marks)} className="flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest bg-[#D4A017] text-[#003366] hover:bg-white">
            <Check size={16} /> Salvar marcações
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-white/10">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTool(t.id); if (t.id !== 'select') setSelectedId(null); }}
            title={t.label}
            aria-pressed={tool === t.id}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-black uppercase tracking-wide ${tool === t.id ? 'bg-white text-[#003366]' : 'text-white/80 hover:bg-white/10'}`}
          >
            {t.icon} <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
        <span className="w-px h-6 bg-white/15 mx-1" />
        {MARK_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => (selected ? updateSelected({ color: c }) : setColor(c))}
            title="Cor"
            className={`w-7 h-7 rounded-full border-2 ${((selected?.color ?? color) === c) ? 'border-[#D4A017] scale-110' : 'border-white/30'}`}
            style={{ background: c }}
          />
        ))}
        <span className="w-px h-6 bg-white/15 mx-1" />
        <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/70">
          Espessura
          <input
            type="range"
            min={isPaintContext ? 0.01 : 0.0015}
            max={isPaintContext ? 0.08 : 0.015}
            step={0.0005}
            value={currentWidth}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-24 accent-[#D4A017]"
          />
        </label>
        {!isPaintContext && (
          <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-white/70 cursor-pointer">
            <input
              type="checkbox"
              checked={selected ? !!selected.dashed : dashed}
              onChange={(e) => (selected ? updateSelected({ dashed: e.target.checked }) : setDashed(e.target.checked))}
              className="accent-[#D4A017]"
            />
            Tracejado
          </label>
        )}
        <span className="flex-1" />
        <button onClick={undo} disabled={history.length === 0} title="Desfazer (Ctrl+Z)" className="flex items-center gap-1 px-3 py-2 rounded-lg text-[11px] font-black uppercase text-white/80 hover:bg-white/10 disabled:opacity-30">
          <Undo2 size={16} /> Desfazer
        </button>
        <button onClick={removeSelected} disabled={!selected} title="Apagar a marca selecionada (Delete)" className="flex items-center gap-1 px-3 py-2 rounded-lg text-[11px] font-black uppercase text-red-300 hover:bg-red-500/20 disabled:opacity-30">
          <Trash2 size={16} /> Apagar
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-auto">
        <div
          ref={svgRef}
          className="relative select-none touch-none"
          style={{ aspectRatio: `${imageWidth} / ${imageHeight}`, maxWidth: '100%', maxHeight: '100%', width: `min(100%, calc((100vh - 170px) * ${imageWidth / imageHeight}))` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { dragRef.current = null; setDraft(null); }}
        >
          <img src={imageUrl} alt="" draggable={false} className="absolute inset-0 w-full h-full object-fill pointer-events-none" />
          <MarkLayer
            marks={shown}
            width={imageWidth}
            height={imageHeight}
            selectedId={selectedId}
            onMarkPointerDown={tool === 'select' ? onMarkPointerDown : undefined}
          />
          {selected && selected.kind !== 'paint' && (
            <svg viewBox={`0 0 ${imageWidth} ${imageHeight}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
              {pairPoints(selected.points).map((p, i) => (
                <circle
                  key={i}
                  cx={p.x * imageWidth}
                  cy={p.y * imageHeight}
                  r={14 * screenToImage}
                  fill={selected.kind === 'curve' && i === 1 ? '#D4A017' : '#ffffff'}
                  stroke="#003366"
                  strokeWidth={2.5 * screenToImage}
                  style={{ pointerEvents: 'auto', cursor: 'grab' }}
                  onPointerDown={onHandlePointerDown(selected.id, i)}
                />
              ))}
            </svg>
          )}
        </div>
      </div>

      <p className="px-4 pb-3 text-center text-[11px] text-white/50 font-medium">
        {tool === 'select'
          ? 'Toque numa marca para selecionar. Arraste as bolinhas para ajustar; na curva, a bolinha amarela dobra a linha.'
          : tool === 'paint'
            ? 'Arraste para pintar a área (fica translúcida).'
            : 'Arraste sobre a imagem para desenhar.'}
      </p>
    </div>
  );
};

export default MarkEditor;
