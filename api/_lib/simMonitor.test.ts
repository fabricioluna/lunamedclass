import { describe, expect, it } from 'vitest';
import { monitorCheckpointNote, monitorReading, monitorStatesOf, splitMonitorLine } from './simMonitor';
import { findSimCase, parseCheckpoint } from './simCase';
import { SIM_CASES } from '../../utils/simComparison';

describe('monitor do Plantão Virtual', () => {
  it('os 3 casos da Emergência têm monitor, e a chegada bate com os sinais vitais da ficha', () => {
    for (const entry of SIM_CASES) {
      const states = monitorStatesOf(entry.id);
      expect(Boolean(states), entry.id).toBe(entry.door === 'emergencia');
      if (!states) continue;
      const vitalsText = findSimCase(entry.id)?.exams.find((e) => e.id === 'sinais-vitais')?.result ?? '';
      const first = states[0].vitals;
      expect(vitalsText, entry.id).toContain(`FC ${first.fc} bpm`);
      expect(vitalsText, entry.id).toContain(`PA ${first.pas}x${first.pad}`);
      expect(vitalsText, entry.id).toContain(`SpO2 ${first.spo2}%`);
      expect(new Set(states.map((s) => s.id)).size).toBe(states.length);
    }
  });

  it('a linha do monitor sai da resposta e não vira intervenção', () => {
    const raw = 'INTERVIR: Cuidado com o nitrato neste paciente.\nMONITOR: hipotensao';
    const { text, state } = splitMonitorLine('emerg-iam-inferior-vd', raw);
    expect(state).toBe('hipotensao');
    expect(parseCheckpoint(text)).toBe('Cuidado com o nitrato neste paciente.');
    expect(splitMonitorLine('emerg-colica-renal', 'OK\n**MONITOR:** analgesia').state).toBe('analgesia');
    expect(parseCheckpoint(splitMonitorLine('emerg-colica-renal', 'OK\nMONITOR: analgesia').text)).toBeNull();
  });

  it('estado inventado ou caso sem monitor não muda nada', () => {
    expect(splitMonitorLine('emerg-colica-renal', 'OK\nMONITOR: parada').state).toBeUndefined();
    expect(splitMonitorLine('ubs-itu-cistite', 'OK\nMONITOR: chegada').state).toBeUndefined();
    expect(monitorReading('ubs-itu-cistite')).toBeUndefined();
    expect(monitorCheckpointNote('ubs-itu-cistite')).toBe('');
  });

  it('o prompt lista os estados e pede a linha final', () => {
    const note = monitorCheckpointNote('emerg-crise-asma');
    expect(note).toContain('- melhora:');
    expect(note).toContain('MONITOR: <estado>');
    expect(monitorReading('emerg-crise-asma', 'melhora')?.vitals.spo2).toBe(96);
  });
});
