import { describe, it, expect } from 'vitest';
import {
  emptyItem, roundCoord, flattenPoints, pairPoints, simplifyStroke, arrowHeadPoints, isValidMark,
  hintAsLabText, usedImageIds, fitWithin, estimateBytes, DEFAULT_HINT_TYPES, withoutUndefined, type Mark,
} from './roteiro';

describe('item novo', () => {
  it('nasce com 3 dicas nos tipos padrão do roteiro', () => {
    const item = emptyItem(['Origem', 'Inserção', 'Ação']);
    expect(item.hints.map((h) => h.type)).toEqual(['Origem', 'Inserção', 'Ação']);
    expect(item.images).toEqual([]);
  });
  it('sem tipos definidos usa o padrão', () => {
    expect(emptyItem().hints.map((h) => h.type)).toEqual(DEFAULT_HINT_TYPES);
  });
});

describe('coordenadas', () => {
  it('arredonda em 4 casas e prende entre 0 e 1', () => {
    expect(roundCoord(0.123456)).toBe(0.1235);
    expect(roundCoord(-0.2)).toBe(0);
    expect(roundCoord(1.4)).toBe(1);
  });
  it('lista plana ida e volta', () => {
    const flat = flattenPoints([{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }]);
    expect(flat).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(pairPoints(flat)).toEqual([{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }]);
  });
});

describe('simplifyStroke', () => {
  it('mantém início e fim e descarta pontos colados', () => {
    const pts = [{ x: 0, y: 0 }, { x: 0.001, y: 0 }, { x: 0.002, y: 0 }, { x: 0.01, y: 0 }, { x: 0.011, y: 0 }];
    const out = simplifyStroke(pts);
    expect(out[0]).toEqual({ x: 0, y: 0 });
    expect(out[out.length - 1]).toEqual({ x: 0.011, y: 0 });
    expect(out.length).toBeLessThan(pts.length);
  });
});

describe('arrowHeadPoints', () => {
  it('vértice na ponta e as abas para trás da direção da seta', () => {
    const [tip, a, b] = arrowHeadPoints({ x: 0, y: 0 }, { x: 100, y: 0 }, 4);
    expect(tip).toEqual({ x: 100, y: 0 });
    expect(a.x).toBeLessThan(100);
    expect(b.x).toBeLessThan(100);
    expect(Math.sign(a.y)).toBe(-Math.sign(b.y));
  });
});

describe('isValidMark', () => {
  const base: Mark = { id: 'm', kind: 'arrow', points: [0.1, 0.1, 0.5, 0.5], color: '#f00', width: 0.004 };
  it('seta com 2 pontos é válida', () => expect(isValidMark(base)).toBe(true));
  it('curva precisa de 3 pontos', () => expect(isValidMark({ ...base, kind: 'curve' })).toBe(false));
  it('coordenada fora de 0–1 é inválida', () => expect(isValidMark({ ...base, points: [0, 0, 1.2, 0] })).toBe(false));
});

describe('hintAsLabText', () => {
  it('usa o formato "Tipo | texto" do Lab', () => {
    expect(hintAsLabText({ type: 'Origem', text: ' Espinha ilíaca ' })).toBe('Origem | Espinha ilíaca');
  });
  it('dica vazia some; sem tipo fica só o texto', () => {
    expect(hintAsLabText({ type: 'Origem', text: '  ' })).toBe('');
    expect(hintAsLabText({ type: '', text: 'Texto' })).toBe('Texto');
  });
});

it('usedImageIds junta as imagens de todas as seções', () => {
  const item = { ...emptyItem(), images: [{ imageId: 'a', marks: [] }, { imageId: 'b', marks: [] }] };
  const other = { ...emptyItem(), images: [{ imageId: 'a', marks: [] }] };
  expect([...usedImageIds([{ items: [item] }, { items: [other] }])].sort()).toEqual(['a', 'b']);
});

describe('fitWithin', () => {
  it('reduz o maior lado e mantém a proporção', () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  });
  it('não aumenta imagem pequena', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

it('uma seção de 40 itens com marcações fica muito abaixo do limite do documento', () => {
  const mark: Mark = { id: 'm1', kind: 'paint', points: Array.from({ length: 200 }, () => 0.1234), color: '#ef4444', width: 0.01 };
  const items = Array.from({ length: 40 }, () => ({ ...emptyItem(), images: [{ imageId: 'img', marks: [mark, mark] }] }));
  expect(estimateBytes({ items })).toBeLessThan(200_000);
});

describe('withoutUndefined', () => {
  it('tira chaves undefined em qualquer profundidade (o Firestore recusa)', () => {
    const section = { title: 'Pelve', items: [{ images: [{ marks: [{ id: 'm', dashed: undefined, points: [0, 1] }] }] }] };
    expect(withoutUndefined(section)).toEqual({ title: 'Pelve', items: [{ images: [{ marks: [{ id: 'm', points: [0, 1] }] }] }] });
    expect(JSON.stringify(withoutUndefined(section))).not.toContain('dashed');
  });

  it('mantém false, 0, null e texto vazio', () => {
    expect(withoutUndefined({ a: false, b: 0, c: null, d: '' })).toEqual({ a: false, b: 0, c: null, d: '' });
  });
});
