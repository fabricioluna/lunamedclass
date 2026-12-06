import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MarkEditor from './MarkEditor';
import type { Mark } from '../../utils/roteiro';

// A área de desenho mede 1000×750 px na tela (foto 1600×1200).
const RECT = { left: 0, top: 0, width: 1000, height: 750, right: 1000, bottom: 750, x: 0, y: 0, toJSON: () => ({}) };

const renderEditor = (initialMarks: Mark[] = []) => {
  const onSave = vi.fn();
  const utils = render(
    <MarkEditor imageUrl="data:," imageWidth={1600} imageHeight={1200} initialMarks={initialMarks} onSave={onSave} onClose={() => {}} />
  );
  const surface = utils.container.querySelector('.touch-none') as HTMLDivElement;
  surface.getBoundingClientRect = () => RECT as DOMRect;
  surface.setPointerCapture = () => {};
  return { ...utils, surface, onSave };
};

const drag = (el: HTMLElement, from: [number, number], to: [number, number], steps = 3) => {
  fireEvent.pointerDown(el, { clientX: from[0], clientY: from[1], pointerId: 1 });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    fireEvent.pointerMove(el, { clientX: from[0] + (to[0] - from[0]) * t, clientY: from[1] + (to[1] - from[1]) * t, pointerId: 1 });
  }
  fireEvent.pointerUp(el, { clientX: to[0], clientY: to[1], pointerId: 1 });
};

beforeEach(() => vi.clearAllMocks());

describe('MarkEditor', () => {
  it('desenha uma seta com coordenadas normalizadas e salva', () => {
    const { surface, onSave } = renderEditor();
    drag(surface, [100, 75], [500, 375]);
    fireEvent.click(screen.getByText('Salvar marcações'));
    const [marks] = onSave.mock.calls[0] as [Mark[]];
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ kind: 'arrow', points: [0.1, 0.1, 0.5, 0.5] });
  });

  // Incidente 2026-12-06: marca sem tracejado ia com dashed: undefined e o Firestore recusava
  // salvar a seção inteira ("Unsupported field value: undefined").
  it('nenhuma marca sai com campo undefined (seta, pincel)', () => {
    const { surface, onSave } = renderEditor();
    drag(surface, [100, 75], [500, 375]);
    fireEvent.click(screen.getByTitle('Pintar área'));
    drag(surface, [100, 100], [600, 400], 10);
    fireEvent.click(screen.getByText('Salvar marcações'));
    const [marks] = onSave.mock.calls[0] as [Mark[]];
    expect(marks).toHaveLength(2);
    marks.forEach((m) => expect(Object.values(m)).not.toContain(undefined));
  });

  it('clique sem arrastar não cria marca', () => {
    const { surface, onSave } = renderEditor();
    drag(surface, [100, 75], [101, 75], 1);
    fireEvent.click(screen.getByText('Salvar marcações'));
    expect(onSave.mock.calls[0][0]).toEqual([]);
  });

  it('pincel cria área pintada; desfazer remove', () => {
    const { surface, onSave } = renderEditor();
    fireEvent.click(screen.getByTitle('Pintar área'));
    drag(surface, [100, 100], [600, 400], 10);
    fireEvent.click(screen.getByTitle('Desfazer (Ctrl+Z)'));
    drag(surface, [100, 100], [600, 400], 10);
    fireEvent.click(screen.getByText('Salvar marcações'));
    const [marks] = onSave.mock.calls[0] as [Mark[]];
    expect(marks).toHaveLength(1);
    expect(marks[0].kind).toBe('paint');
    expect(marks[0].points.length).toBeGreaterThanOrEqual(4);
  });

  it('curva nasce com 3 pontos (controle no meio) e tracejado vale para a marca', () => {
    const { surface, onSave } = renderEditor();
    fireEvent.click(screen.getByTitle('Curva'));
    fireEvent.click(screen.getByLabelText('Tracejado'));
    drag(surface, [0, 0], [1000, 750]);
    fireEvent.click(screen.getByText('Salvar marcações'));
    const [marks] = onSave.mock.calls[0] as [Mark[]];
    expect(marks[0]).toMatchObject({ kind: 'curve', dashed: true, points: [0, 0, 0.5, 0.5, 1, 1] });
  });

  it('mantém as marcas que já existiam', () => {
    const existing: Mark = { id: 'm1', kind: 'line', points: [0.2, 0.2, 0.3, 0.3], color: '#ef4444', width: 0.004 };
    const { surface, onSave } = renderEditor([existing]);
    drag(surface, [100, 75], [500, 375]);
    fireEvent.click(screen.getByText('Salvar marcações'));
    expect((onSave.mock.calls[0][0] as Mark[]).map((m) => m.id)[0]).toBe('m1');
  });
});
