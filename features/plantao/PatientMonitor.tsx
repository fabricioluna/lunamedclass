import React, { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import { ecgSample, pam, plethSample, vitalAlarms, type MonitorVitals, type VitalAlarm } from '../../utils/simMonitor';

// Monitor multiparamétrico de beira-leito (pedido do usuário em 2026-12-16): traçado de DII e
// pletismografia correndo como num monitor real, números grandes à direita e alarme piscando quando
// um parâmetro sai da faixa. Os números variam um pouco, como no monitor de verdade.

interface Props {
  vitals: MonitorVitals;
  changed?: boolean; // os números acabaram de mudar: pisca o quadro por alguns segundos
}

const SWEEP_PX_PER_S = 110;
const RESP_COLOR = '#facc15';

const jitter = (v: MonitorVitals, tick: number): MonitorVitals => {
  const wobble = (n: number) => Math.round(Math.sin(tick * 1.7 + n) * 1.4);
  return { ...v, fc: v.fc + wobble(1), spo2: Math.min(100, v.spo2 + (Math.sin(tick * 0.9) > 0.85 ? -1 : 0)), fr: v.fr + (Math.sin(tick * 0.6) > 0.9 ? 1 : 0) };
};

const Wave: React.FC<{ color: string; height: number; sample: (tCycle: number) => number; periodS: number; scale: number; baseline: number }> = ({
  color, height, sample, periodS, scale, baseline,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const params = useRef({ sample, periodS, scale, baseline });
  params.current = { sample, periodS, scale, baseline };

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.clientWidth, height);
    };
    resize();
    window.addEventListener('resize', resize);
    let x = 0;
    let lastY: number | null = null;
    let phase = 0;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const width = canvas.clientWidth;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const steps = Math.max(1, Math.round(dt * SWEEP_PX_PER_S));
      const { sample: s, periodS: p, scale: k, baseline: b } = params.current;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < steps; i++) {
        phase = (phase + 1 / SWEEP_PX_PER_S / p) % 1;
        const y = height * b - s(phase) * k;
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 1, 0, 14, height); // barra que apaga à frente do traço
        if (lastY !== null && x > 0) {
          ctx.beginPath();
          ctx.moveTo(x - 1, lastY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        lastY = y;
        x += 1;
        if (x >= width) {
          x = 0;
          lastY = null;
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [color, height]);

  return <canvas ref={ref} style={{ height }} className="w-full block" />;
};

const Param: React.FC<{ label: string; unit: string; color: string; alarm: boolean; children: React.ReactNode; small?: React.ReactNode }> = ({
  label, unit, color, alarm, children, small,
}) => (
  <div className={`px-3 py-2 border-b border-white/10 ${alarm ? 'animate-pulse bg-red-600/40' : ''}`}>
    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest" style={{ color }}>
      <span>{label}</span>
      <span className="opacity-70 normal-case">{unit}</span>
    </div>
    <div className="font-mono font-bold leading-none mt-1" style={{ color }}>{children}</div>
    {small && <div className="font-mono text-[11px] mt-0.5" style={{ color }}>{small}</div>}
  </div>
);

const PatientMonitor: React.FC<Props> = ({ vitals, changed }) => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 2500);
    return () => window.clearInterval(id);
  }, []);
  const shown = jitter(vitals, tick);
  const alarms = vitalAlarms(vitals);
  const has = (a: VitalAlarm) => alarms.has(a);
  const beatS = 60 / Math.max(20, shown.fc);
  const breathS = 60 / Math.max(6, shown.fr);

  return (
    <div className={`rounded-2xl overflow-hidden bg-black border-4 ${changed ? 'border-amber-400' : 'border-gray-700'} shadow-lg transition-colors`}>
      <div className="flex items-center justify-between px-3 py-1 bg-gray-900 text-[10px] font-bold uppercase tracking-widest text-gray-400">
        <span>Monitor multiparamétrico · adulto</span>
        {alarms.size > 0 ? (
          <span className="flex items-center gap-1 text-red-400 animate-pulse"><BellRing size={12} /> Alarme</span>
        ) : (
          <span className="text-green-500">Sem alarmes</span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_9.5rem] sm:grid-cols-[1fr_11rem]">
        <div className="border-r border-white/10">
          <div className="px-2 pt-1 text-[10px] font-bold text-green-400">II · 25 mm/s</div>
          <Wave color="#4ade80" height={92} sample={(t) => ecgSample(t, shown.rhythm)} periodS={beatS} scale={42} baseline={0.62} />
          <div className="px-2 pt-1 text-[10px] font-bold text-cyan-300">Pleth</div>
          <Wave color="#67e8f9" height={58} sample={plethSample} periodS={beatS} scale={34} baseline={0.82} />
          <div className="px-2 pt-1 text-[10px] font-bold" style={{ color: RESP_COLOR }}>Resp</div>
          <Wave color={RESP_COLOR} height={48} sample={(t) => Math.sin(t * Math.PI * 2)} periodS={breathS} scale={14} baseline={0.5} />
        </div>
        <div>
          <Param label="FC" unit="bpm" color="#4ade80" alarm={has('fc')}><span className="text-4xl sm:text-5xl">{shown.fc}</span></Param>
          <Param label="SpO2" unit="%" color="#67e8f9" alarm={has('spo2')}><span className="text-3xl sm:text-4xl">{shown.spo2}</span></Param>
          <Param label="PNI" unit="mmHg" color="#f87171" alarm={has('pa')} small={`(${pam(vitals)})`}>
            <span className="text-2xl sm:text-3xl">{vitals.pas}/{vitals.pad}</span>
          </Param>
          <div className="grid grid-cols-2">
            <Param label="FR" unit="irpm" color={RESP_COLOR} alarm={has('fr')}><span className="text-2xl">{shown.fr}</span></Param>
            <Param label="Temp" unit="°C" color="#e5e7eb" alarm={has('temp')}>
              <span className="text-2xl">{vitals.temp.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
            </Param>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientMonitor;
