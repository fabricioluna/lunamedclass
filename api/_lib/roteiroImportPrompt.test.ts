import { describe, expect, it } from 'vitest';
import { buildImportPrompt } from './roteiroImportPrompt';
import { parsePromptArea } from './roteiroAreaPrompt';

describe('prompt de importar roteiro', () => {
  it('anatomia por padrão; histologia quando pedido', () => {
    expect(buildImportPrompt('Ílio', 'roteiro.pdf')).toContain('ANATOMIA HUMANA');
    const histo = buildImportPrompt('Epitélio', 'lamina.pdf', 'histologia');
    expect(histo).toContain('HISTOLOGIA HUMANA');
    expect(histo).toContain('lâminas ao microscópio');
  });

  it('área desconhecida vira anatomia (o cliente não escolhe prompt livre)', () => {
    expect(parsePromptArea('histologia')).toBe('histologia');
    expect(parsePromptArea('qualquer coisa')).toBe('anatomia');
    expect(parsePromptArea(undefined)).toBe('anatomia');
  });
});
