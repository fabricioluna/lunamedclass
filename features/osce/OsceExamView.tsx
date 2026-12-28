import React, { useEffect, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { AcademicUnit, SimulationInfo, StaticOsceStation } from '../../types';
import { fetchOsceStationsOnce } from '../../services/osceService';
import { EXAM_MINUTES, EXAM_STATION_COUNTS, examAverage, pickExamStations, type ExamStationResult } from '../../utils/osceExam';
import { normalizeStaticStation } from '../../utils/osceStation';
import OsceView, { ResultsDashboard } from './OsceView';

interface OsceExamViewProps {
  discipline: SimulationInfo;
  unit: AcademicUnit;
  onBack: () => void;
  onSaveResult: (average: number, timeSpent: number, stationCount: number) => void;
}

const optionClass = (active: boolean) =>
  `px-5 py-3 rounded-xl text-sm font-bold border-2 ${active ? 'bg-[#003366] border-[#003366] text-white' : 'border-gray-200 text-gray-600 hover:border-[#003366]'}`;

const OsceExamView: React.FC<OsceExamViewProps> = ({ discipline, unit, onBack, onSaveResult }) => {
  const [stations, setStations] = useState<StaticOsceStation[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [count, setCount] = useState(EXAM_STATION_COUNTS[0]);
  const [minutes, setMinutes] = useState(EXAM_MINUTES[0]);
  const [circuit, setCircuit] = useState<StaticOsceStation[]>([]);
  const [results, setResults] = useState<ExamStationResult[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchOsceStationsOnce()
      .then((all) => {
        if (cancelled) return;
        setStations(all.filter((s): s is StaticOsceStation =>
          s.mode === 'clinical' && s.disciplineId === discipline.id && (s.unit || 'N1') === unit));
      })
      .catch((error) => {
        console.error('Erro ao carregar as estações da prova:', error);
        if (!cancelled) setLoadError(true);
      });
    return () => { cancelled = true; };
  }, [discipline.id, unit]);

  const start = () => {
    setResults([]);
    setCircuit(pickExamStations(stations ?? [], count));
    window.scrollTo({ top: 0 });
  };

  const current = circuit[results.length];
  if (current) {
    return (
      <OsceView
        key={current.id}
        station={current}
        onBack={() => { if (confirm('Sair agora encerra a prova sem nota. Sair mesmo assim?')) setCircuit([]); }}
        exam={{
          label: `Estação ${results.length + 1} de ${circuit.length}`,
          limitSeconds: minutes * 60,
          onDone: (result, timeSpent) => {
            const next = [...results, { station: current, result, timeSpent }];
            setResults(next);
            window.scrollTo({ top: 0 });
            if (next.length === circuit.length) onSaveResult(examAverage(next), next.reduce((sum, r) => sum + r.timeSpent, 0), next.length);
          },
        }}
      />
    );
  }

  if (circuit.length > 0) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-8 pb-24">
        <section className="bg-white rounded-[2rem] border border-gray-200 p-8 text-center">
          <h1 className="text-xl font-black text-[#003366]">Resultado da prova</h1>
          <p className="mt-3 text-6xl font-black text-[#003366]">{examAverage(results).toFixed(1).replace('.', ',')}</p>
          <p className="mt-2 text-sm text-gray-600">Média de {results.length} estações</p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={start} className="px-6 py-4 rounded-xl bg-[#D4A017] text-[#003366] text-sm font-black">Fazer outra prova</button>
            <button onClick={onBack} className="px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black">Voltar às estações</button>
          </div>
        </section>
        <div className="mt-6 space-y-3">
          {results.map(({ station, result, timeSpent }, i) => (
            <details key={station.id} className="bg-white rounded-2xl border border-gray-200">
              <summary className="p-5 cursor-pointer text-sm font-bold text-[#003366]">
                {i + 1}. {station.title} <span className="float-right font-black">{result.grade.toFixed(1).replace('.', ',')}</span>
              </summary>
              <div className="px-3 pb-5">
                <ResultsDashboard result={result} timer={timeSpent} normalized={normalizeStaticStation(station)} checklist={station.checklist} tip={station.tip} />
              </div>
            </details>
          ))}
        </div>
      </div>
    );
  }

  const available = Math.min(count, stations?.length ?? 0);
  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-10">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-sm font-bold text-[#003366] mb-6"><ArrowLeft size={16} /> Voltar às estações</button>
      <section className="bg-white rounded-[2rem] border border-gray-200 p-6 md:p-8">
        <h1 className="text-2xl font-black text-[#003366]">Modo prova do OSCE</h1>
        <p className="mt-2 text-sm text-gray-600 leading-relaxed">
          {discipline.title}, unidade {unit}. As estações vêm uma atrás da outra, cada uma com o seu tempo. Quando o tempo acaba, vale o que você montou. A correção de todas aparece no fim.
        </p>
        {loadError ? <p role="alert" className="mt-6 text-sm font-bold text-red-600">Não foi possível carregar as estações. Volte e tente de novo.</p>
          : stations === null ? <p className="mt-6 text-sm text-gray-500">Carregando estações...</p>
          : stations.length === 0 ? <p className="mt-6 text-sm text-gray-600">Ainda não há estações nesta unidade.</p>
          : (
            <>
              <fieldset className="mt-6">
                <legend className="text-sm font-bold text-gray-700 mb-2">Quantas estações</legend>
                <div className="flex flex-wrap gap-2">{EXAM_STATION_COUNTS.map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)} className={optionClass(count === n)}>{n}</button>)}</div>
              </fieldset>
              <fieldset className="mt-6">
                <legend className="text-sm font-bold text-gray-700 mb-2">Tempo em cada uma</legend>
                <div className="flex flex-wrap gap-2">{EXAM_MINUTES.map((n) => <button key={n} aria-pressed={minutes === n} onClick={() => setMinutes(n)} className={optionClass(minutes === n)}>{n} minutos</button>)}</div>
              </fieldset>
              <button onClick={start} className="mt-8 inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-[#D4A017] text-[#003366] text-sm font-black hover:bg-[#003366] hover:text-white transition-colors">
                <Play size={16} /> Começar com {available} {available === 1 ? 'estação' : 'estações'}
              </button>
            </>
          )}
      </section>
    </div>
  );
};

export default OsceExamView;
