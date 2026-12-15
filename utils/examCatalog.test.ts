import { describe, expect, it } from 'vitest';
import { EXAM_CATALOG, findCatalogExam, resolveExamResult, searchCatalog } from './examCatalog';

const defaults = { 'beira-leito': 'Sem alterações.', ecg: 'ECG no retorno.', laboratorio: 'Lab no retorno.', imagem: 'Imagem no retorno.' };

describe('catálogo de exames', () => {
  it('não repete id nem rótulo', () => {
    expect(new Set(EXAM_CATALOG.map((e) => e.id)).size).toBe(EXAM_CATALOG.length);
    expect(new Set(EXAM_CATALOG.map((e) => e.label)).size).toBe(EXAM_CATALOG.length);
  });

  it('rótulos sem dois-pontos, porque o resultado entra na conversa como "rótulo: resultado"', () => {
    for (const e of EXAM_CATALOG) expect(e.label).not.toContain(':');
  });

  it('usa o resultado do caso quando existe e o padrão da categoria no resto', () => {
    const caseExams = [{ id: 'ecg', result: 'Supra em DII.' }];
    expect(resolveExamResult('ecg', caseExams, defaults)).toBe('Supra em DII.');
    expect(resolveExamResult('hemograma', caseExams, defaults)).toBe('Lab no retorno.');
    expect(resolveExamResult('fundo-de-olho', caseExams, defaults)).toBe('Sem alterações.');
    expect(resolveExamResult('inexistente', caseExams, defaults)).toBeUndefined();
  });

  it('busca sem acento e sem maiúsculas', () => {
    expect(searchCatalog('torax').map((e) => e.id)).toEqual(['rx-torax', 'angio-tc-torax']);
    expect(searchCatalog('ECG').every((e) => e.category === 'ecg')).toBe(true);
    expect(searchCatalog('').length).toBe(EXAM_CATALOG.length);
    expect(findCatalogExam('troponina')?.category).toBe('laboratorio');
  });
});
