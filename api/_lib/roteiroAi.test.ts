import { describe, expect, it } from 'vitest';
import {
  buildHintsPrompt, hintCacheKey, hintsFromFields, hintsToFields, monthKeyUtc, parseHintsResponse,
  sanitizeHintRequest, usageDocPath,
} from './roteiroAi';

describe('teto mensal', () => {
  it('mês em UTC, igual à regra', () => {
    expect(monthKeyUtc(Date.parse('2026-12-31T23:30:00-03:00'))).toBe('2027-01');
    expect(usageDocPath('u1', Date.parse('2026-12-06T12:00:00Z'))).toBe('aiUsage/u1_2026-12');
  });
});

describe('cache de dicas', () => {
  it('mesma estrutura e tipos (sem acento/caixa/espaços) → mesma chave; outros tipos → outra', () => {
    const a = hintCacheKey('Fêmur', ['Localização', 'Relações', 'Função']);
    expect(hintCacheKey('  femur ', ['localizacao', 'RELAÇÕES', 'função'])).toBe(a);
    expect(hintCacheKey('Fêmur', ['Origem', 'Relações', 'Função'])).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{40}$/);
  });

  it('anatomia mantém as chaves antigas; histologia tem chave própria', () => {
    const anatomia = hintCacheKey('Núcleo', ['Aspecto', 'Localização', 'Função']);
    expect(hintCacheKey('Núcleo', ['Aspecto', 'Localização', 'Função'], 'anatomia')).toBe(anatomia);
    expect(hintCacheKey('Núcleo', ['Aspecto', 'Localização', 'Função'], 'histologia')).not.toBe(anatomia);
  });

  it('ida e volta pelo formato do Firestore', () => {
    const hints = { question: 'Qual osso?', hints: [{ type: 'A', text: '1' }, { type: 'B', text: '2' }, { type: 'C', text: '' }] };
    expect(hintsFromFields(hintsToFields('Fêmur', hints, 'u', 0), ['A', 'B', 'C'])).toEqual(hints);
  });
});

describe('pedido e resposta', () => {
  it('valida o pedido: 1–40 itens, todos com nome; completa 3 tipos', () => {
    expect(sanitizeHintRequest([{ answer: ' Fêmur ', hintTypes: ['Origem'] }])).toEqual([{ answer: 'Fêmur', hintTypes: ['Origem', '', ''] }]);
    expect(sanitizeHintRequest([])).toBeNull();
    expect(sanitizeHintRequest([{ answer: '' }])).toBeNull();
    expect(sanitizeHintRequest(Array.from({ length: 41 }, () => ({ answer: 'x' })))).toBeNull();
  });

  it('lê a resposta pelo índice, ignora índice inválido e item sem texto', () => {
    const items = [{ answer: 'Fêmur', hintTypes: ['Origem', 'Inserção', 'Ação'] }, { answer: 'Tíbia', hintTypes: ['', '', ''] }];
    const raw = JSON.stringify({ items: [
      { i: 1, question: 'Qual osso?', hints: [{ type: 'Localização', text: 'Perna' }] },
      { i: 7, question: 'x', hints: [{ text: 'y' }] },
      { i: 0, question: 'q', hints: [] },
    ] });
    const out = parseHintsResponse('```json\n' + raw + '\n```', items);
    expect([...out.keys()]).toEqual([1]);
    expect(out.get(1)?.hints).toEqual([{ type: 'Localização', text: 'Perna' }, { type: '', text: '' }, { type: '', text: '' }]);
    expect(parseHintsResponse('não é json', items).size).toBe(0);
  });

  it('o prompt lista as estruturas com os tipos e proíbe entregar o nome', () => {
    const prompt = buildHintsPrompt([{ answer: 'Fêmur', hintTypes: ['Origem', '', 'Ação'] }], { roteiroTitle: 'MI', sectionTitle: 'Coxa' });
    expect(prompt).toContain('0. Fêmur — tipos: Origem, livre, Ação');
    expect(prompt).toContain('NUNCA contém o nome');
    expect(prompt).toContain('ANATOMIA HUMANA');
  });

  it('prompt de histologia fala de lâminas e usa as referências de histologia', () => {
    const prompt = buildHintsPrompt([{ answer: 'Célula caliciforme', hintTypes: ['Aspecto na lâmina', '', ''] }], { roteiroTitle: 'Epitélios', sectionTitle: 'Revestimento', area: 'histologia' });
    expect(prompt).toContain('HISTOLOGIA HUMANA');
    expect(prompt).toContain('lâminas');
    expect(prompt).toContain('Junqueira');
    expect(prompt).not.toContain('Netter');
  });
});
