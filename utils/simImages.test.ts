import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPARISON_CASES } from './simComparison';
import { examImageForEvent, interpretationEvent, interpretationKey, isInterpretationEvent, SIM_CASE_IMAGES, simMood } from './simImages';

describe('SIM_CASE_IMAGES', () => {
  it('tem imagens para todos os casos do teste', () => {
    for (const c of COMPARISON_CASES) expect(SIM_CASE_IMAGES[c.id]).toBeDefined();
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
  const exams = [
    { id: 'ecg', label: 'ECG de 12 derivações' },
    { id: 'ecg-direitas', label: 'ECG com derivações direitas (V3R/V4R)' },
    { id: 'sinais', label: 'Sinais vitais e glicemia capilar' },
  ];
  const images = SIM_CASE_IMAGES['emerg-iam-inferior-vd'];

  it('acha a imagem do ECG pelo rótulo do resultado', () => {
    expect(examImageForEvent('ECG de 12 derivações: Supra...', exams, images)).toBe('/plantao/emerg-dor-ecg-12.webp');
    expect(examImageForEvent('ECG com derivações direitas (V3R/V4R): Supra em V4R.', exams, images)).toBe('/plantao/emerg-dor-ecg-direitas.webp');
  });

  it('não devolve imagem para exame sem imagem ou caso sem ficha', () => {
    expect(examImageForEvent('Sinais vitais e glicemia capilar: PA 94x58', exams, images)).toBeUndefined();
    expect(examImageForEvent('ECG de 12 derivações: x', exams, undefined)).toBeUndefined();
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
