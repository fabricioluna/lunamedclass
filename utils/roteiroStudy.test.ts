import { describe, it, expect } from 'vitest';
import { roteiroToLabSimulation, studyPhotos, roteiroDeckId, DEFAULT_ROTEIRO_QUESTION, recolorMarks } from './roteiroStudy';
import { emptyItem, type Mark, type Roteiro, type RoteiroImage, type RoteiroSection } from './roteiro';

const mark: Mark = { id: 'm', kind: 'arrow', points: [0.1, 0.1, 0.5, 0.5], color: '#ef4444', width: 0.004 };
const img = (id: string): RoteiroImage => ({ id, ownerId: 'u', storagePath: `roteiros/u/${id}.webp`, width: 1600, height: 1200, sizeBytes: 1, hash: id, label: 'Pelve — vista anterior', createdAt: 0 });
const images = new Map([['a', img('a')], ['b', img('b')]]);
const roteiro: Roteiro = { id: 'r1', ownerId: 'u', title: 'Membro inferior', hintTypes: ['Origem', 'Inserção', 'Ação'], sections: [], createdAt: 0, updatedAt: 0 };

const item = (answer: string, imageIds: string[], hints = ['', '', '']) => ({
  ...emptyItem(['Origem', 'Inserção', 'Ação']),
  answer,
  hints: ['Origem', 'Inserção', 'Ação'].map((type, i) => ({ type, text: hints[i] })),
  images: imageIds.map((imageId) => ({ imageId, marks: [mark] })),
});

const pelve: RoteiroSection = {
  id: 's1', ownerId: 'u', title: 'Pelve', order: 0,
  items: [
    item('Ílio', ['a'], ['Parte superior', '', '']),
    item('Ísquio', ['a', 'b']),
    item('Púbis', []),
    item('', ['a']),
  ],
};
const coxa: RoteiroSection = { id: 's2', ownerId: 'u', title: 'Coxa', order: 1, items: [item('Fêmur', ['b'])] };

describe('roteiroToLabSimulation', () => {
  it('cada foto de cada item vira um card; item sem foto ou sem resposta fica de fora', () => {
    const { simulation, skippedWithoutImage } = roteiroToLabSimulation(roteiro, [pelve, coxa], images, 's1');
    expect(simulation.questions.map((q) => q.answer)).toEqual(['Ílio', 'Ísquio', 'Ísquio']);
    expect(skippedWithoutImage).toBe(1);
    expect(simulation.title).toBe('Membro inferior — Pelve');
    expect(simulation.id).toBe(roteiroDeckId('r1', 's1'));
  });

  it('dicas no formato do Lab e pergunta padrão', () => {
    const { simulation } = roteiroToLabSimulation(roteiro, [pelve], images, 's1');
    expect(simulation.questions[0].aiIdentification).toBe('Origem | Parte superior');
    expect(simulation.questions[0].aiLocation).toBeUndefined();
    expect(simulation.questions[0].question).toBe(DEFAULT_ROTEIRO_QUESTION);
  });

  it('nome da foto é neutro (não entrega a resposta)', () => {
    const { simulation } = roteiroToLabSimulation(roteiro, [pelve], images, 's1');
    expect(simulation.questions.map((q) => q.imageName)).toEqual(['Foto 1', 'Foto 2', 'Foto 3']);
    expect(simulation.questions[0].roteiroImage?.storagePath).toBe('roteiros/u/a.webp');
  });

  it('roteiro inteiro junta todas as seções, com id de baralho próprio', () => {
    const { simulation } = roteiroToLabSimulation(roteiro, [pelve, coxa], images, null);
    expect(simulation.questions).toHaveLength(4);
    expect(simulation.id).toBe('roteiro_r1_todas');
  });

  it('foto apagada do banco não gera card', () => {
    const { simulation } = roteiroToLabSimulation(roteiro, [coxa], new Map([['a', img('a')]]), 's2');
    expect(simulation.questions).toHaveLength(0);
  });
});

describe('studyPhotos', () => {
  it('mesma foto em vários itens vira uma foto com várias camadas', () => {
    const photos = studyPhotos(pelve, images);
    expect(photos.map((p) => p.image.id)).toEqual(['a', 'b']);
    expect(photos[0].layers.map((l) => l.answer)).toEqual(['Ílio', 'Ísquio', 'Sem resposta']);
    expect(photos[1].layers.map((l) => l.answer)).toEqual(['Ísquio']);
  });
});

it('recolorMarks troca só a cor', () => {
  expect(recolorMarks([mark], '#3b82f6')[0]).toEqual({ ...mark, color: '#3b82f6' });
});

describe('área no flashcard', () => {
  it('histologia usa a pergunta padrão e o rótulo de histologia', async () => {
    const { roteiroToLabSimulation: build } = await import('./roteiroStudy');
    const roteiro = { id: 'r', ownerId: 'o', title: 'Epitélios', area: 'histologia', hintTypes: [], sections: [], createdAt: 0, updatedAt: 0 };
    const section = { id: 's', ownerId: 'o', title: 'S', order: 0, items: [{ id: 'i', answer: 'Célula caliciforme', question: '', hints: [], images: [{ imageId: 'img', marks: [] }] }] };
    const images = new Map([['img', { id: 'img', ownerId: 'o', storagePath: 'p', width: 1, height: 1, sizeBytes: 1, hash: '', label: '', createdAt: 0 }]]);
    const { simulation } = build(roteiro, [section], images, null);
    expect(simulation.category).toBe('Histologia');
    expect(simulation.questions[0].question).toBe('Qual estrutura/célula está indicada?');
  });
});
