import { describe, expect, it } from 'vitest';
import { aiUsageDocId, applyGeneratedHints, itemsNeedingHints, ownStorageBytes } from './roteiroQuota';
import { emptyItem } from './roteiro';

describe('cotas', () => {
  it('id do uso no mês UTC', () => {
    expect(aiUsageDocId('u', new Date('2026-12-31T23:30:00-03:00'))).toBe('u_2027-01');
  });

  it('referência não ocupa a cota de fotos', () => {
    expect(ownStorageBytes([{ sizeBytes: 100 }, { sizeBytes: 50, fileOwnerId: 'outro' }, { sizeBytes: 10 }])).toBe(110);
  });
});

describe('dicas por IA', () => {
  const withHint = { ...emptyItem(), answer: 'Tíbia', hints: [{ type: 'Origem', text: 'minha' }, { type: 'B', text: '' }, { type: 'C', text: '' }] };
  const empty = { ...emptyItem(['Origem', 'Inserção', 'Ação']), answer: 'Fêmur' };
  const unnamed = emptyItem();

  it('só itens com nome e sem nenhuma dica', () => {
    expect(itemsNeedingHints({ items: [withHint, empty, unnamed] })).toEqual([empty]);
  });

  it('preenche só o que está vazio (pergunta e dicas) e aceita o tipo trocado pela IA', () => {
    const generated = { question: 'Qual osso?', hints: [{ type: 'Localização', text: 'Coxa' }, { type: 'Inserção', text: 'y' }, { type: 'Ação', text: '' }] };
    const out = applyGeneratedHints({ ...empty, question: 'Minha pergunta' }, generated);
    expect(out.question).toBe('Minha pergunta');
    expect(out.hints).toEqual([{ type: 'Localização', text: 'Coxa' }, { type: 'Inserção', text: 'y' }, { type: 'Ação', text: '' }]);
    expect(applyGeneratedHints(withHint, generated).hints[0]).toEqual({ type: 'Origem', text: 'minha' });
    expect(applyGeneratedHints(empty, generated).question).toBe('Qual osso?');
  });
});
