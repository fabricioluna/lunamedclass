import { describe, expect, it } from 'vitest';
import { AREAS, areaConfig, areaOf, isRoteiroArea } from './roteiroArea';

describe('área do roteiro', () => {
  it('sem área (roteiro antigo) ou valor estranho = anatomia', () => {
    expect(areaOf({})).toBe('anatomia');
    expect(areaOf(null)).toBe('anatomia');
    expect(areaOf({ area: 'patologia' })).toBe('anatomia');
    expect(areaOf({ area: 'histologia' })).toBe('histologia');
    expect(isRoteiroArea('histologia')).toBe(true);
  });

  it('cada área tem 3 tipos de dica padrão que estão na própria lista, e a pergunta padrão entre as sugeridas', () => {
    for (const config of Object.values(AREAS)) {
      expect(config.defaultHintTypes).toHaveLength(3);
      config.defaultHintTypes.forEach((t) => expect(config.hintTypeOptions).toContain(t));
      expect(config.suggestedQuestions).toContain(config.defaultQuestion);
    }
  });

  it('histologia guarda foto maior, ainda abaixo do limite de 1,5 MB da regra do Storage', () => {
    expect(areaConfig({ area: 'histologia' }).maxImageSide).toBeGreaterThan(areaConfig({}).maxImageSide);
    expect(areaConfig({ area: 'histologia' }).targetImageBytes).toBeLessThan(1.5 * 1024 * 1024);
  });
});
