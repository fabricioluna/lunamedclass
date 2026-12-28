import { describe, expect, it } from 'vitest';
import type { Question } from '../types';
import {
  AREAS_CONHECIMENTO, classificationFields, classificationLabel, DEFAULT_SUBAREAS, groupByArea, groupForReview,
  hasSubareaLabel, isClassified, parseDrafts, parseSubareas, toDraft,
} from './classification';

const question = (firebaseId: string, extra: Partial<Question> = {}): Question => ({
  id: firebaseId, firebaseId, disciplineId: 'ucvii', theme: 't', q: 'q', options: ['a', 'b', 'c', 'd'], answer: 0,
  explanation: '', tag: 'Teórica', isPractical: false, ...extra,
});

describe('lista de áreas e subáreas', () => {
  it('tem as 8 áreas aprovadas, todas com subáreas', () => {
    expect(AREAS_CONHECIMENTO.map((a) => a.label)).toEqual([
      'Clínica Médica', 'Cirurgia Geral', 'Ginecologia e Obstetrícia', 'Pediatria',
      'Medicina da Família e Comunidade', 'Saúde Mental', 'Saúde Coletiva', 'Ciclo básico',
    ]);
    expect(groupByArea(DEFAULT_SUBAREAS).every((g) => g.subareas.length >= 5)).toBe(true);
  });

  it('não repete id', () => {
    expect(new Set(DEFAULT_SUBAREAS.map((s) => s.id)).size).toBe(DEFAULT_SUBAREAS.length);
  });

  it('usa a lista inicial só quando nada foi gravado', () => {
    expect(parseSubareas(undefined)).toEqual(DEFAULT_SUBAREAS);
    expect(parseSubareas([])).toEqual([]);
  });

  it('descarta subárea sem área conhecida', () => {
    const valid = { id: 's1', label: 'Radiologia', areaId: 'clinica' };
    expect(parseSubareas([valid, { id: 's2', label: 'Solta' }, { id: 's3', label: 'X', areaId: 'outra' }, null])).toEqual([valid]);
  });

  it('acusa nome repetido só dentro da mesma área', () => {
    expect(hasSubareaLabel(DEFAULT_SUBAREAS, 'basico', ' anatomia ')).toBe(true);
    expect(hasSubareaLabel(DEFAULT_SUBAREAS, 'clinica', 'Anatomia')).toBe(false);
    expect(hasSubareaLabel(DEFAULT_SUBAREAS, 'basico', 'Anatomia', 'basico-anatomia')).toBe(false);
  });
});

describe('classificação da questão', () => {
  it('a área vem sempre da subárea', () => {
    expect(classificationFields(DEFAULT_SUBAREAS, 'go-parto')).toEqual({ areaConhecimentoId: 'go', subareaConhecimentoId: 'go-parto' });
    expect(classificationFields(DEFAULT_SUBAREAS, '')).toEqual({});
    expect(classificationFields(DEFAULT_SUBAREAS, 'apagada')).toEqual({});
  });

  it('subárea que saiu da lista conta como sem classificação', () => {
    expect(isClassified(question('1', { subareaConhecimentoId: 'go-parto' }), DEFAULT_SUBAREAS)).toBe(true);
    expect(isClassified(question('1', { subareaConhecimentoId: 'apagada' }), DEFAULT_SUBAREAS)).toBe(false);
    expect(isClassified(question('1'), DEFAULT_SUBAREAS)).toBe(false);
  });

  it('mostra área e subárea juntas', () => {
    expect(classificationLabel(question('1', { subareaConhecimentoId: 'basico-anatomia' }), DEFAULT_SUBAREAS)).toBe('Ciclo básico › Anatomia');
    expect(classificationLabel(question('1'), DEFAULT_SUBAREAS)).toBeNull();
  });
});

describe('conferência das sugestões', () => {
  it('junta as duvidosas primeiro e as demais por subárea, da maior para a menor', () => {
    const questions = ['1', '2', '3', '4', '5', '6'].map((id) => question(id));
    const drafts = {
      1: toDraft({ subareaId: 'go-parto', sure: true }),
      2: toDraft({ subareaId: 'basico-anatomia', sure: true }),
      3: toDraft({ subareaId: 'basico-anatomia', sure: true }),
      4: toDraft({ subareaId: 'go-parto', sure: false }),
      5: toDraft({ subareaId: null, sure: true }),
    };
    const groups = groupForReview(questions, drafts, DEFAULT_SUBAREAS);
    expect(groups.map((g) => [g.key, g.questions.map((q) => q.id)])).toEqual([
      ['duvida', ['4', '5']], ['basico-anatomia', ['2', '3']], ['go-parto', ['1']],
    ]);
  });

  it('corrigir a linha não muda o grupo', () => {
    const drafts = { 1: { suggested: 'go-parto', chosen: 'go-obstetricia', sure: true } };
    expect(groupForReview([question('1')], drafts, DEFAULT_SUBAREAS)[0].key).toBe('go-parto');
  });

  it('rascunho corrompido não derruba a tela', () => {
    expect(parseDrafts('{')).toEqual({});
    expect(parseDrafts(null)).toEqual({});
    expect(parseDrafts('[]')).toEqual({});
    const ok = toDraft({ subareaId: 'go-parto', sure: true });
    expect(parseDrafts(JSON.stringify({ a: ok, b: { chosen: 1 } }))).toEqual({ a: ok });
  });
});
