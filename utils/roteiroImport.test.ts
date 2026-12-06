import { describe, expect, it } from 'vitest';
import {
  clampImportText, countOutlineItems, MAX_IMPORT_CHARS, mergeSections, outlineToSections,
  parseModelJson, parsePlainOutline, sanitizeOutline,
} from './roteiroImport';
import { pdfItemsToText } from './pdfText';

describe('sanitizeOutline', () => {
  it('limpa espaços, tira repetidos (sem diferenciar maiúsculas) e seção vazia', () => {
    const outline = sanitizeOutline({
      title: '  Membro   inferior ',
      sections: [
        { title: 'Pelve', items: ['Acetábulo', ' acetábulo ', '', 42, 'Ílio'] },
        { title: 'Vazia', items: [] },
        'lixo',
      ],
    });
    expect(outline).toEqual({ title: 'Membro inferior', sections: [{ title: 'Pelve', items: ['Acetábulo', 'Ílio'] }] });
  });

  it('recusa o que não tem seções com itens', () => {
    expect(sanitizeOutline(null)).toBeNull();
    expect(sanitizeOutline({ sections: 'x' })).toBeNull();
    expect(sanitizeOutline({ sections: [{ title: 'A', items: [] }] })).toBeNull();
  });

  it('seção sem título vira "Seção"', () => {
    expect(sanitizeOutline({ sections: [{ items: ['Fêmur'] }] })?.sections[0].title).toBe('Seção');
  });
});

describe('parseModelJson', () => {
  it('aceita JSON puro e embrulhado em ```json', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson('não é json')).toBeNull();
  });
});

describe('parsePlainOutline (sem IA)', () => {
  it('reconhece títulos (##, dois-pontos, MAIÚSCULAS) e tira marcadores', () => {
    const outline = parsePlainOutline([
      'PELVE',
      '1. Acetábulo',
      '- Espinha ilíaca anterossuperior',
      '',
      'Coxa:',
      '• Fêmur',
      'a) Trocânter maior',
      '## Perna e pé',
      'Tíbia',
    ].join('\n'), 'Membro inferior');
    expect(outline?.sections).toEqual([
      { title: 'Pelve', items: ['Acetábulo', 'Espinha ilíaca anterossuperior'] },
      { title: 'Coxa', items: ['Fêmur', 'Trocânter maior'] },
      { title: 'Perna e pé', items: ['Tíbia'] },
    ]);
  });

  it('pula frase longa de texto corrido', () => {
    const text = ['Pelve:', 'Este roteiro é um guia de estudo e não dispensa o uso do atlas', 'Ílio'].join('\n');
    expect(parsePlainOutline(text)?.sections[0].items).toEqual(['Ílio']);
  });

  it('sem títulos, tudo vai para "Geral"', () => {
    expect(parsePlainOutline('Fêmur\nTíbia')?.sections).toEqual([{ title: 'Geral', items: ['Fêmur', 'Tíbia'] }]);
  });

  it('sigla curta em maiúsculas dentro de lista com marcador continua item', () => {
    expect(parsePlainOutline('Ossos:\n- LCA')?.sections[0].items).toEqual(['LCA']);
  });
});

describe('montagem', () => {
  const outline = { title: 'Membro inferior', sections: [{ title: 'Pelve', items: ['Ílio'] }, { title: 'Coxa', items: ['Fêmur', 'Ílio'] }] };

  it('não dividir junta tudo numa seção (sem repetir)', () => {
    expect(mergeSections(outline).sections).toEqual([{ title: 'Membro inferior', items: ['Ílio', 'Fêmur'] }]);
    expect(countOutlineItems(outline)).toBe(3);
  });

  it('vira seções do roteiro com itens vazios nos tipos de dica escolhidos', () => {
    const [pelve] = outlineToSections(outline, 'eu', ['Origem', 'Inserção', 'Ação']);
    expect(pelve).toMatchObject({ ownerId: 'eu', title: 'Pelve', order: 0 });
    expect(pelve.items[0]).toMatchObject({ answer: 'Ílio', images: [] });
    expect(pelve.items[0].hints.map((h) => h.type)).toEqual(['Origem', 'Inserção', 'Ação']);
  });

  it('corta texto grande no limite e avisa', () => {
    expect(clampImportText('a'.repeat(MAX_IMPORT_CHARS + 10))).toMatchObject({ truncated: true });
    expect(clampImportText('a  b\n\n\n\nc')).toEqual({ text: 'a b\n\nc', truncated: false });
  });
});

describe('pdfItemsToText', () => {
  it('quebra linha onde o PDF marca fim de linha', () => {
    expect(pdfItemsToText([{ str: 'PELVE', hasEOL: true }, { str: '1. Ílio ' }, { str: 'direito', hasEOL: true }])).toBe('PELVE\n1. Ílio direito\n');
  });
});
