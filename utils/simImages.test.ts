import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIM_CASES } from './simComparison';
import { EXAM_CATALOG } from './examCatalog';
import { examImageForEvent, interpretationEvent, interpretationKey, isInterpretationEvent, SIM_CASE_IMAGES, simMood } from './simImages';

describe('SIM_CASE_IMAGES', () => {
  it('tem imagens para todos os casos do Plantão Virtual', () => {
    for (const c of SIM_CASES) expect(SIM_CASE_IMAGES[c.id], c.id).toBeDefined();
  });

  it('aponta só para arquivos que existem em public/', () => {
    const paths = Object.values(SIM_CASE_IMAGES).flatMap((img) => [
      img.scene,
      ...Object.values(img.portraits),
      ...Object.values(img.exams),
      ...(img.companion ? [img.companion.src] : []),
    ]);
    for (const p of paths) expect(existsSync(join(process.cwd(), 'public', p)), p).toBe(true);
  });
});

describe('simMood', () => {
  it('fica aliviado no fim, tenso após intervenção e neutro no resto', () => {
    expect(simMood(false, false)).toBe('neutro');
    expect(simMood(true, false)).toBe('tenso');
    expect(simMood(true, true)).toBe('aliviado');
  });
});

describe('examImageForEvent', () => {
  const images = SIM_CASE_IMAGES['emerg-iam-inferior-vd'];

  it('acha a imagem do ECG pelo rótulo do catálogo', () => {
    expect(examImageForEvent('ECG de 12 derivações: Supra...', images)).toBe('/plantao/emerg-dor-ecg-12.webp');
    expect(examImageForEvent('ECG com derivações direitas (V3R/V4R): Supra em V4R.', images)).toBe('/plantao/emerg-dor-ecg-direitas.webp');
  });

  it('não devolve imagem para exame sem imagem ou caso sem ficha', () => {
    expect(examImageForEvent('Sinais vitais: PA 94x58', images)).toBeUndefined();
    expect(examImageForEvent('ECG de 12 derivações: x', undefined)).toBeUndefined();
  });

  it('todo exame com imagem existe no catálogo', () => {
    for (const img of Object.values(SIM_CASE_IMAGES)) for (const id of Object.keys(img.exams)) expect(EXAM_CATALOG.some((e) => e.id === id), id).toBe(true);
  });
});

describe('interpretação pedida ao preceptor', () => {
  it('vira um evento reconhecível, com chave igual ao trecho antes dos dois-pontos', () => {
    const e = interpretationEvent('ECG de 12 derivações', 'Supra em DII, DIII e aVF.');
    expect(isInterpretationEvent(e)).toBe(true);
    expect(e.split(':')[0]).toBe(interpretationKey('ECG de 12 derivações'));
    expect(e.endsWith('Supra em DII, DIII e aVF.')).toBe(true);
    expect(isInterpretationEvent('ECG de 12 derivações: x')).toBe(false);
  });
});
