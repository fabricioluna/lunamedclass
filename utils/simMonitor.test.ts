import { describe, expect, it } from 'vitest';
import { ecgSample, formatVitals, monitorEvent, pam, vitalAlarms, type MonitorVitals } from './simMonitor';

const base: MonitorVitals = { fc: 52, pas: 94, pad: 58, fr: 20, spo2: 95, temp: 36.2, rhythm: 'sinusal-supra-st' };

describe('monitor: números e alarmes', () => {
  it('texto para a conversa, com PAM e ritmo', () => {
    expect(pam(base)).toBe(70);
    expect(formatVitals(base)).toBe('FC 52 bpm, PA 94x58 mmHg (PAM 70), FR 20 irpm, SpO2 95%, temperatura 36,2 °C, ritmo sinusal com supradesnivelamento de ST na derivação monitorada (DII).');
    expect(monitorEvent(base, true)).toMatch(/^Monitor: os números mudaram\./);
  });
  it('alarmes nas faixas de adulto', () => {
    expect([...vitalAlarms(base)]).toEqual([]);
    expect([...vitalAlarms({ ...base, fc: 46, pas: 72, pad: 40, spo2: 87 })].sort()).toEqual(['fc', 'pa', 'spo2']);
  });
  it('traçado: o QRS é o pico, e o supra de ST levanta o segmento', () => {
    expect(ecgSample(0.27, 'sinusal')).toBeGreaterThan(1);
    expect(ecgSample(0.4, 'sinusal-supra-st')).toBeGreaterThan(ecgSample(0.4, 'sinusal') + 0.2);
  });
});
