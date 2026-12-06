import { describe, expect, it } from 'vitest';
import {
  copySections, countModelItems, findOwnEquivalent, groupBankByRoteiro, matchesBankSearch,
  modelFromRoteiro, roteiroIndex, sectionsFromModel, type PublicBankEntry,
} from './roteiroCopy';
import type { Roteiro, RoteiroImage, RoteiroSection } from './roteiro';

const section: RoteiroSection = {
  id: 's1',
  ownerId: 'dono',
  title: 'Pelve',
  order: 0,
  items: [
    {
      id: 'i1', answer: 'Acetábulo', question: '', hints: [{ type: 'Origem', text: 'x' }, { type: 'Inserção', text: '' }, { type: 'Ação', text: '' }],
      images: [
        { imageId: 'fA', marks: [{ id: 'm', kind: 'arrow', points: [0.1, 0.1, 0.2, 0.2], color: '#fff', width: 0.004 }] },
        { imageId: 'sem_par', marks: [] },
      ],
    },
    { id: 'i2', answer: '  ', question: '', hints: [{ type: '', text: '' }, { type: '', text: '' }, { type: '', text: '' }], images: [] },
  ],
};

const roteiro: Roteiro = { id: 'r1', ownerId: 'dono', title: ' Membro inferior ', hintTypes: ['Origem', 'Inserção', 'Ação'], sections: [{ id: 's1', title: 'Pelve' }], createdAt: 0, updatedAt: 0 };

const image = (over: Partial<RoteiroImage>): RoteiroImage => ({
  id: 'x', ownerId: 'eu', storagePath: 'roteiros/eu/x.webp', width: 10, height: 10, sizeBytes: 1, hash: 'h', label: '', createdAt: 0, ...over,
});

describe('copySections', () => {
  it('gera ids novos, troca o dono e as fotos, e tira foto sem par', () => {
    const [copy] = copySections([section], 'eu', new Map([['fA', 'meuA']]));
    expect(copy.id).not.toBe('s1');
    expect(copy.ownerId).toBe('eu');
    expect(copy.items[0].id).not.toBe('i1');
    expect(copy.items[0].images).toEqual([{ imageId: 'meuA', marks: section.items[0].images[0].marks }]);
  });

  it('não compartilha referência com o original (editar a cópia não muda o original)', () => {
    const [copy] = copySections([section], 'eu', new Map([['fA', 'meuA']]));
    copy.items[0].images[0].marks[0].points[0] = 0.9;
    copy.items[0].hints[0].text = 'mudou';
    expect(section.items[0].images[0].marks[0].points[0]).toBe(0.1);
    expect(section.items[0].hints[0].text).toBe('x');
  });

  it('roteiroIndex lista id e título na ordem', () => {
    expect(roteiroIndex([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }])).toEqual([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }]);
  });
});

describe('findOwnEquivalent', () => {
  it('acha pelo mesmo arquivo ou pelo mesmo hash', () => {
    const mine = [image({ id: 'm1', storagePath: 'roteiros/outro/f.webp', hash: 'zz' }), image({ id: 'm2', hash: 'abc' })];
    expect(findOwnEquivalent(image({ id: 'src', storagePath: 'roteiros/outro/f.webp', hash: 'q' }), mine)?.id).toBe('m1');
    expect(findOwnEquivalent(image({ id: 'src', storagePath: 'roteiros/outro/g.webp', hash: 'abc' }), mine)?.id).toBe('m2');
    expect(findOwnEquivalent(image({ id: 'src', storagePath: 'roteiros/outro/g.webp', hash: 'novo' }), mine)).toBeUndefined();
  });
});

describe('modelos', () => {
  it('modelo guarda só texto e pula item sem resposta', () => {
    const model = modelFromRoteiro(roteiro, [section], 5);
    expect(model).toMatchObject({ id: 'r1', title: 'Membro inferior', updatedAt: 5 });
    expect(model.sections[0].items).toEqual([{ answer: 'Acetábulo', question: '', hints: section.items[0].hints }]);
    expect(JSON.stringify(model)).not.toContain('imageId');
    expect(countModelItems(model)).toBe(1);
    expect(modelFromRoteiro({ ...roteiro, periodId: 'p5', disciplineId: 'uc9' }, [section], 0)).toMatchObject({ periodId: 'p5', disciplineId: 'uc9' });
  });

  it('roteiro a partir do modelo nasce sem fotos, com os tipos das dicas', () => {
    const model = modelFromRoteiro(roteiro, [section], 0);
    const [s] = sectionsFromModel({ ...model, sections: [{ title: 'Pelve', items: [{ answer: 'Ílio', question: '', hints: [] }] }] }, 'eu');
    expect(s.ownerId).toBe('eu');
    expect(s.items[0]).toMatchObject({ answer: 'Ílio', images: [] });
    expect(s.items[0].hints.map((h) => h.type)).toEqual(['Origem', 'Inserção', 'Ação']);
  });
});

describe('banco público', () => {
  const entry = (over: Partial<PublicBankEntry>): PublicBankEntry => ({
    id: 'e', ownerId: 'o', imageId: 'i', storagePath: '', width: 1, height: 1, answer: 'Espinha ilíaca anterossuperior',
    roteiroId: 'r', roteiroTitle: 'Membro inferior', sectionTitle: 'Pelve', createdAt: 0, ...over,
  });

  it('busca sem acento, em qualquer ordem, em estrutura/roteiro/seção', () => {
    expect(matchesBankSearch(entry({}), 'iliaca espinha')).toBe(true);
    expect(matchesBankSearch(entry({}), 'PELVE')).toBe(true);
    expect(matchesBankSearch(entry({}), 'fêmur')).toBe(false);
    expect(matchesBankSearch(entry({}), '   ')).toBe(true);
  });

  it('agrupa por roteiro (dono + id)', () => {
    const groups = groupBankByRoteiro([entry({ id: '1' }), entry({ id: '2', roteiroId: 'r2', roteiroTitle: 'Tórax' }), entry({ id: '3' })]);
    expect(groups.map((g) => [g.title, g.entries.length])).toEqual([['Membro inferior', 2], ['Tórax', 1]]);
  });
});
