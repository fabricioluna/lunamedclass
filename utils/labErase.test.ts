import { describe, expect, it } from 'vitest';
import { chunk, collectLabFileUrls } from './labErase';

const question = (extra: object) => ({ id: 'q', question: '', answer: '', ...extra });

describe('collectLabFileUrls', () => {
  it('junta imagens e peças 3D de questões e do banco, sem repetir', () => {
    const sims = [
      { questions: [question({ imageUrl: 'a.png' }), question({ model3d: { modelUrl: 'osso.glb', modelName: 'Osso' } })] },
      { questions: [question({ imageUrl: 'a.png' }), question({})] },
    ];
    expect(collectLabFileUrls(sims, [{ url: 'osso.glb' }, { url: 'solta.glb' }])).toEqual(['a.png', 'osso.glb', 'solta.glb']);
  });

  it('aceita registro antigo sem lista de questões', () => {
    expect(collectLabFileUrls([{ questions: undefined as never }], [])).toEqual([]);
  });
});

describe('chunk', () => {
  it('divide em grupos e não perde o resto', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});
