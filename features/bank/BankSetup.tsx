import React, { useMemo, useState } from 'react';
import { ChevronDown, ClipboardCheck, Play, SlidersHorizontal, Zap } from 'lucide-react';
import { SubareaConhecimento } from '../../types';
import { groupByArea } from '../../utils/classification';
import {
  BANK_DIFFICULTIES, BANK_PILES, BANK_TYPES, filterBank, NO_BANK_FILTERS, pickBalanced, pickQuick, SECONDS_PER_QUESTION, shuffle,
  type BankFilters, type BankIndexEntry, type BankPile, type BankProgress, type BankSession,
} from '../../utils/questionBank';
import { answersFromBank, performanceByArea } from '../../utils/areaPerformance';
import AreaPerformanceList from '../../components/AreaPerformanceList';

interface BankSetupProps {
  entries: BankIndexEntry[];
  progress: BankProgress;
  subareas: SubareaConhecimento[];
  isStarting: boolean;
  onStart: (mode: BankSession['mode'], title: string, picked: BankIndexEntry[]) => void;
  onResetProgress: () => void;
}

const QUICK_SIZE = 10;
const CUSTOM_SIZES = [10, 20, 30, 50];
const EXAM_SIZES = [20, 50, 100];

const toggle = <T,>(list: T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

const Chip: React.FC<{ active: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ active, onClick, disabled, children }) => (
  <button
    onClick={onClick}
    aria-pressed={active}
    disabled={disabled}
    className={`px-4 py-2 rounded-full text-xs font-bold border-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
      active ? 'bg-[#003366] border-[#003366] text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-[#003366]'}`}
  >
    {children}
  </button>
);

const PRIMARY = 'inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black hover:bg-[#D4A017] hover:text-[#003366] transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

const BankSetup: React.FC<BankSetupProps> = ({ entries, progress, subareas, isStarting, onStart, onResetProgress }) => {
  const [filters, setFilters] = useState<BankFilters>(NO_BANK_FILTERS);
  const [size, setSize] = useState(10);
  const [examSize, setExamSize] = useState(20);

  const available = useMemo(() => filterBank(entries, progress, filters), [entries, progress, filters]);
  const pileCounts = useMemo(() => Object.fromEntries(
    BANK_PILES.map((p) => [p.id, filterBank(entries, progress, { ...filters, pile: p.id }).length])
  ) as Record<BankPile, number>, [entries, progress, filters]);
  const areas = useMemo(() => groupByArea(subareas).flatMap(({ area, subareas: items }) => {
    const ofArea = entries.filter((e) => e.areaId === area.id);
    if (ofArea.length === 0) return [];
    const withCount = items.flatMap((s) => {
      const count = ofArea.filter((e) => e.subareaId === s.id).length;
      return count > 0 ? [{ ...s, count }] : [];
    });
    return [{ area, count: ofArea.length, subareas: withCount }];
  }), [entries, subareas]);
  const performance = useMemo(() => performanceByArea(answersFromBank(entries, progress), subareas), [entries, progress, subareas]);

  // O simulado segue as 7 áreas do Enamed; Ciclo básico só entra em treino.
  const examEntries = useMemo(() => entries.filter((e) => e.areaId !== 'basico'), [entries]);
  const examCount = Math.min(examSize, examEntries.length);

  const setAreas = (areaId: string) => setFilters((f) => {
    const areaIds = toggle(f.areaIds, areaId);
    const kept = new Set(subareas.filter((s) => areaIds.includes(s.areaId)).map((s) => s.id));
    return { ...f, areaIds, subareaIds: f.subareaIds.filter((id) => kept.has(id)) };
  });

  const trainArea = (areaId: string, label: string) =>
    onStart('study', label, pickQuick(entries.filter((e) => e.areaId === areaId), progress, QUICK_SIZE));

  return (
    <div className="space-y-6">
      <section className="bg-[#003366] text-white rounded-[2rem] p-6 md:p-8 flex flex-col md:flex-row md:items-center gap-5">
        <div className="flex-grow">
          <h2 className="text-xl font-black flex items-center gap-2"><Zap size={20} className="text-[#D4A017]" /> {Math.min(QUICK_SIZE, entries.length)} questões agora</h2>
          <p className="mt-1 text-sm text-blue-100">Começa pelas que você ainda não respondeu e completa com as que errou ou chutou.</p>
        </div>
        <button
          onClick={() => onStart('study', 'Treino rápido', pickQuick(entries, progress, QUICK_SIZE))}
          disabled={isStarting}
          className="shrink-0 px-8 py-4 rounded-xl bg-[#D4A017] text-[#003366] text-sm font-black hover:bg-white transition-colors disabled:opacity-50"
        >
          {isStarting ? 'Abrindo...' : 'Começar'}
        </button>
      </section>

      <details className="bg-white rounded-[2rem] border border-gray-200 group" open>
        <summary className="cursor-pointer list-none p-6 md:p-8 flex items-center justify-between">
          <h2 className="text-xl font-black text-[#003366] flex items-center gap-2"><SlidersHorizontal size={20} /> Montar meu treino</h2>
          <ChevronDown size={20} className="text-gray-400 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-6 pb-6 md:px-8 md:pb-8 space-y-6">
          <fieldset>
            <legend className="text-sm font-bold text-gray-700 mb-2">Quais questões</legend>
            <div className="flex flex-wrap gap-2">
              {BANK_PILES.map((p) => (
                <Chip key={p.id} active={filters.pile === p.id} disabled={pileCounts[p.id] === 0 && filters.pile !== p.id} onClick={() => setFilters((f) => ({ ...f, pile: p.id }))}>
                  {p.label} ({pileCounts[p.id]})
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-bold text-gray-700 mb-2">Áreas <span className="font-medium text-gray-500">(nenhuma marcada = todas)</span></legend>
            <div className="flex flex-wrap gap-2">
              {areas.map(({ area, count }) => (
                <Chip key={area.id} active={filters.areaIds.includes(area.id)} onClick={() => setAreas(area.id)}>{area.label} ({count})</Chip>
              ))}
            </div>
            {areas.filter(({ area, subareas: items }) => filters.areaIds.includes(area.id) && items.length > 1).map(({ area, subareas: items }) => (
              <div key={area.id} className="mt-3 pl-4 border-l-2 border-[#D4A017]/40">
                <p className="text-xs font-bold text-gray-500 mb-2">Subáreas de {area.label}</p>
                <div className="flex flex-wrap gap-2">
                  {items.map((s) => (
                    <Chip key={s.id} active={filters.subareaIds.includes(s.id)} onClick={() => setFilters((f) => ({ ...f, subareaIds: toggle(f.subareaIds, s.id) }))}>
                      {s.label} ({s.count})
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          <div className="grid gap-6 md:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-bold text-gray-700 mb-2">Tipo</legend>
              <div className="flex flex-wrap gap-2">
                {BANK_TYPES.map((t) => <Chip key={t.id} active={filters.types.includes(t.id)} onClick={() => setFilters((f) => ({ ...f, types: toggle(f.types, t.id) }))}>{t.label}</Chip>)}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-bold text-gray-700 mb-2">Dificuldade</legend>
              <div className="flex flex-wrap gap-2">
                {BANK_DIFFICULTIES.map((d) => <Chip key={d.id} active={filters.difficulties.includes(d.id)} onClick={() => setFilters((f) => ({ ...f, difficulties: toggle(f.difficulties, d.id) }))}>{d.label}</Chip>)}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
            <label className="text-sm font-bold text-gray-700">
              Quantidade
              <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="ml-2 p-3 bg-gray-50 border rounded-xl text-sm font-bold">
                {CUSTOM_SIZES.map((n) => <option key={n} value={n}>até {n}</option>)}
              </select>
            </label>
            <button
              onClick={() => onStart('study', 'Treino personalizado', shuffle(available).slice(0, size))}
              disabled={available.length === 0 || isStarting}
              className={PRIMARY}
            >
              <Play size={16} /> {available.length === 0 ? 'Nenhuma questão com estes filtros' : `Treinar ${Math.min(size, available.length)} questões`}
            </button>
          </div>
        </div>
      </details>

      <section className="bg-white rounded-[2rem] border border-gray-200 p-6 md:p-8">
        <h2 className="text-xl font-black text-[#003366] flex items-center gap-2"><ClipboardCheck size={20} /> Simulado</h2>
        <p className="mt-1 text-sm text-gray-600 leading-relaxed">
          Como na prova: sem correção durante, com o relógio à vista e o resultado só no fim. As questões se revezam entre as áreas do Enamed.
        </p>
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex gap-2">
            {EXAM_SIZES.map((n) => <Chip key={n} active={examSize === n} onClick={() => setExamSize(n)}>{n} questões</Chip>)}
          </div>
          <button onClick={() => onStart('exam', 'Simulado', pickBalanced(examEntries, examSize))} disabled={examCount === 0 || isStarting} className={PRIMARY}>
            <Play size={16} /> Fazer simulado
          </button>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          {examCount < examSize && `O banco tem ${examCount} questões para simulado no momento. `}
          Tempo de referência: {Math.round((examCount * SECONDS_PER_QUESTION) / 60)} minutos, o mesmo ritmo do Enamed 2026.
        </p>
      </section>

      <section className="bg-white rounded-[2rem] border border-gray-200 p-6 md:p-8">
        <h2 className="text-xl font-black text-[#003366]">Meu desempenho no banco</h2>
        {performance.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">Responda as primeiras questões para ver em quais áreas você está bem e onde precisa treinar.</p>
        ) : (
          <>
            <AreaPerformanceList
              rows={performance}
              renderAction={(area) => (
                <button onClick={(e) => { e.preventDefault(); trainArea(area.id, area.label); }} disabled={isStarting} className="shrink-0 px-3 py-2 -my-2 text-xs font-black text-[#8a6500] hover:text-[#003366]">
                  Treinar esta área
                </button>
              )}
            />
            <button
              onClick={() => { if (confirm('Zerar todo o seu progresso no banco, inclusive as questões marcadas? Não dá para desfazer.')) onResetProgress(); }}
              className="mt-4 text-xs font-bold text-gray-500 underline hover:text-red-600"
            >
              Zerar meu progresso no banco
            </button>
          </>
        )}
      </section>
    </div>
  );
};

export default BankSetup;
