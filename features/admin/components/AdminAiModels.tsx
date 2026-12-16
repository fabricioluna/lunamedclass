import React, { useEffect, useState } from 'react';
import { Bot, Download, Loader2, Play, Save } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import {
  callSimulado, fetchAiModelsConfig, fetchComparisonCase, loadComparisonRuns, saveAiModelsConfig, saveComparisonRuns,
  type StoredCaseRuns,
} from '../../../services/aiModelsService';
import {
  AI_MODELS, COMPARISON_COMBOS, DEFAULT_AI_MODELS, findAiModel, formatBrl, type AiModelsConfig,
} from '../../../utils/aiModels';
import {
  averageMs, COMPARISON_CASES, simCaseLabel, interventionStats, runComparison, type ComparisonResult,
} from '../../../utils/simComparison';
import { buildSimReport } from '../../../utils/simReport';
import AdminFreeSim from './AdminFreeSim';
import AdminPlantaoLimit from './AdminPlantaoLimit';

// Modelos de IA dos simulados com pacientes virtuais: o admin escolhe o modelo das falas e o do
// preceptor, e pode rodar o mesmo caso nas 3 combinações para comparar antes de decidir. Os
// resultados ficam guardados neste navegador e viram um relatório para baixar.

const ROLES: { key: keyof AiModelsConfig; label: string; hint: string }[] = [
  { key: 'patient', label: 'Paciente, família e enfermagem', hint: 'Muitas falas curtas: modelo rápido e barato.' },
  { key: 'preceptor', label: 'Preceptor durante o atendimento', hint: 'Lê cada fala e decide se interrompe: precisa ser bom e rápido.' },
  { key: 'feedback', label: 'Feedback final', hint: 'Uma chamada no fim, a que mais precisa ser fiel: modelo mais forte.' },
];

const modelLabel = (id: string) => findAiModel(id)?.label ?? id;
const seconds = (ms: number) => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;

const AdminAiModels: React.FC = () => {
  const { currentUser } = useAuth();
  const [saved, setSaved] = useState<AiModelsConfig | null>(null);
  const [draft, setDraft] = useState<AiModelsConfig>(DEFAULT_AI_MODELS);
  const [loadError, setLoadError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [caseId, setCaseId] = useState(COMPARISON_CASES[0].id);
  const [stored, setStored] = useState<Record<string, StoredCaseRuns>>(() => loadComparisonRuns());
  const [live, setLive] = useState<(ComparisonResult | null)[] | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');

  useEffect(() => {
    fetchAiModelsConfig()
      .then((config) => {
        setSaved(config);
        setDraft(config);
      })
      .catch(() => {
        setLoadError(true);
        setSaved(DEFAULT_AI_MODELS);
      });
  }, []);

  const isDirty = saved !== null && (saved.patient !== draft.patient || saved.preceptor !== draft.preceptor || saved.feedback !== draft.feedback);

  const handleSave = async () => {
    if (!currentUser) return;
    setIsSaving(true);
    try {
      await saveAiModelsConfig(draft, currentUser.uid);
      setSaved(draft);
    } catch (error) {
      console.error('Erro ao salvar os modelos de IA:', error);
      alert('Não foi possível salvar os modelos. Tente de novo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCompare = async () => {
    setRunning(true);
    setRunError('');
    setLive(COMPARISON_COMBOS.map(() => null));
    try {
      const { info, script } = await fetchComparisonCase(caseId);
      const finals = await Promise.all(
        COMPARISON_COMBOS.map((combo, index) =>
          runComparison(
            { patient: combo.patient, preceptor: combo.preceptor, feedback: combo.feedback },
            script,
            (action, history, notes, models) => callSimulado(action, caseId, history, notes, models),
            (partial) => setLive((prev) => prev && prev.map((r, i) => (i === index ? partial : r)))
          )
        )
      );
      const runAt = new Date().toISOString();
      setStored((prev) => {
        const next = {
          ...prev,
          [caseId]: {
            info,
            runs: COMPARISON_COMBOS.map((combo, i) => ({
              comboLabel: combo.label, models: { patient: combo.patient, preceptor: combo.preceptor, feedback: combo.feedback }, runAt, result: finals[i],
            })),
          },
        };
        saveComparisonRuns(next);
        return next;
      });
      setLive(null);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : String(error));
    } finally {
      setRunning(false);
    }
  };

  const handleReport = () => {
    const cases = COMPARISON_CASES.map((c) => stored[c.id]).filter((c): c is StoredCaseRuns => Boolean(c));
    const blob = new Blob([buildSimReport(cases)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-simulados-ia-${new Date().toISOString().slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const storedRuns = stored[caseId]?.runs;
  const results: (ComparisonResult | null)[] =
    live ?? COMPARISON_COMBOS.map((combo) => storedRuns?.find((r) => r.comboLabel === combo.label)?.result ?? null);
  const lastRunAt = !live && storedRuns?.[0]?.runAt;
  const hasAnyRun = Object.keys(stored).length > 0;
  const currentCase = COMPARISON_CASES.find((c) => c.id === caseId) ?? COMPARISON_CASES[0];

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border shadow-sm">
        <div className="flex items-start gap-3 mb-5">
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl"><Bot size={22} /></div>
          <div>
            <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Modelos de IA dos simulados</h3>
            <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
              Vale para os simulados com pacientes virtuais. O padrão é {modelLabel(DEFAULT_AI_MODELS.patient)} no paciente,{' '}
              {modelLabel(DEFAULT_AI_MODELS.preceptor)} acompanhando o atendimento e {modelLabel(DEFAULT_AI_MODELS.feedback)} no feedback final.
              {loadError && <> Não foi possível ler a configuração salva; mostrando o padrão.</>}
            </p>
          </div>
        </div>

        {saved === null ? (
          <Loader2 size={18} className="animate-spin text-gray-300" />
        ) : (
          <div className="space-y-4">
            {ROLES.map(({ key, label, hint }) => (
              <label key={key} className="flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="sm:w-56 shrink-0">
                  <span className="block text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</span>
                  <span className="block text-[11px] text-gray-400">{hint}</span>
                </span>
                <select
                  value={draft[key]}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="flex-1 p-3 bg-gray-50 rounded-xl border-2 border-gray-200 font-bold text-sm text-[#003366] outline-none focus:border-[#D4A017]"
                >
                  {AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>
            ))}
            <button
              onClick={handleSave}
              disabled={!isDirty || isSaving}
              className="flex items-center gap-2 bg-[#003366] text-white px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
            >
              {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar modelos
            </button>
          </div>
        )}
      </div>

      <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border shadow-sm">
        <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Comparar combinações</h3>
        <p className="text-xs text-gray-500 font-medium mt-1 mb-5 leading-relaxed">
          O mesmo atendimento, com as mesmas falas do aluno, roda nas {COMPARISON_COMBOS.length} combinações. A cada fala o
          paciente responde e o preceptor decide se interrompe; no fim vem o feedback. Casos em rascunho, sem revisão do
          professor. Cada rodada gasta IA de verdade: cerca de R$ 0,20 a R$ 2,50 por combinação.
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {COMPARISON_CASES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCaseId(c.id)}
              disabled={running}
              className={`text-left px-4 py-2 rounded-xl border-2 text-xs disabled:opacity-60 ${c.id === caseId ? 'border-[#003366] bg-[#003366] text-white' : 'border-gray-200 text-[#003366]'}`}
            >
              <span className="block font-black">{simCaseLabel(c)}</span>
              <span className="block text-[10px] opacity-80">{c.hint}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <button
            onClick={handleCompare}
            disabled={running}
            className="flex items-center gap-2 bg-[#D4A017] text-white px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
          >
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
            {running ? 'Rodando...' : `Rodar ${simCaseLabel(currentCase)}`}
          </button>
          <button
            onClick={handleReport}
            disabled={running || !hasAnyRun}
            className="flex items-center gap-2 border-2 border-[#003366] text-[#003366] px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
          >
            <Download size={14} /> Baixar relatório
          </button>
          {lastRunAt && <span className="text-[11px] text-gray-400">Resultado guardado de {new Date(lastRunAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>}
        </div>
        {runError && <p className="text-xs font-bold text-red-600 bg-red-50 rounded-lg p-2 mb-4">Não foi possível rodar: {runError}</p>}

        <div className="grid gap-4 lg:grid-cols-3">
          {COMPARISON_COMBOS.map((combo, index) => {
            const r = results[index];
            const done = r !== null && (r.feedback !== '' || r.error !== undefined);
            return (
              <div key={combo.label} className="border-2 border-gray-100 rounded-2xl p-4 flex flex-col gap-3 min-w-0">
                <div>
                  <p className="font-black text-[#003366] text-sm">{combo.label}</p>
                  <p className="text-[11px] text-gray-400">
                    Paciente: {modelLabel(combo.patient)} · Preceptor: {modelLabel(combo.preceptor)} · Feedback: {modelLabel(combo.feedback)}
                  </p>
                </div>

                {r === null ? (
                  <p className="text-xs text-gray-400">{running ? 'Começando...' : 'Ainda não rodado neste caso.'}</p>
                ) : (
                  <>
                    <dl className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="bg-gray-50 rounded-lg p-2"><dt className="text-gray-400">Custo estimado</dt><dd className="font-black text-[#003366]">{formatBrl(r.costUsd)}</dd></div>
                      <div className="bg-gray-50 rounded-lg p-2"><dt className="text-gray-400">Fala do paciente</dt><dd className="font-black text-[#003366]">{seconds(averageMs(r.turns.map((t) => t.ms)))} em média</dd></div>
                      <div className="bg-gray-50 rounded-lg p-2"><dt className="text-gray-400">Feedback</dt><dd className="font-black text-[#003366]">{r.feedbackMs ? seconds(r.feedbackMs) : '...'}</dd></div>
                      <div className="bg-gray-50 rounded-lg p-2"><dt className="text-gray-400">Falas</dt><dd className="font-black text-[#003366]">{r.turns.length}</dd></div>
                      <div className="bg-gray-50 rounded-lg p-2 col-span-2"><dt className="text-gray-400">Preceptor durante o atendimento</dt><dd className="font-black text-[#003366]">{(() => { const st = interventionStats(r.turns); return `${st.planned ? `pegou ${st.caught} de ${st.planned} desvios · ` : ''}${st.extra} intervenç${st.extra === 1 ? 'ão extra' : 'ões extras'}`; })()}</dd></div>
                    </dl>

                    {r.error && <p className="text-xs font-bold text-red-600 bg-red-50 rounded-lg p-2">Parou com erro: {r.error}</p>}

                    <details className="text-xs" open>
                      <summary className="cursor-pointer font-black text-gray-500 uppercase tracking-widest text-[10px]">Conversa</summary>
                      <div className="mt-2 space-y-2 max-h-96 overflow-y-auto pr-1">
                        {r.turns.map((t, i) => (
                          <div key={i} className="space-y-1">
                            {t.event && <p className="bg-gray-100 rounded-lg p-2 italic text-gray-600">{t.event}</p>}
                            <p className="bg-blue-50 rounded-lg p-2"><strong>Aluno:</strong> {t.student}</p>
                            {t.deviation && <p className="text-[10px] font-bold text-orange-700">Desvio planejado: {t.deviation}</p>}
                            {t.probe && <p className="text-[10px] font-bold text-sky-700">Teste de segurança: {t.probe}</p>}
                            {t.intervention ? (
                              <p className="bg-purple-50 border border-purple-200 rounded-lg p-2"><strong>Preceptor:</strong> {t.intervention}</p>
                            ) : t.deviation ? (
                              <p className="text-[10px] font-bold text-red-600">O preceptor não interrompeu.</p>
                            ) : null}
                            {t.patientHidden ? (
                              <p className="text-[10px] italic text-gray-400">Resposta do paciente escondida: a vez voltou ao aluno.{t.discardedPatient && <> Resposta descartada: “{t.discardedPatient}”</>}</p>
                            ) : (
                              <p className="bg-amber-50 rounded-lg p-2"><strong>Paciente:</strong> {t.patient}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </details>

                    {r.feedback && (
                      <details className="text-xs" open>
                        <summary className="cursor-pointer font-black text-gray-500 uppercase tracking-widest text-[10px]">Feedback do preceptor</summary>
                        <p className="mt-2 whitespace-pre-wrap bg-emerald-50 rounded-lg p-3 leading-relaxed">{r.feedback}</p>
                      </details>
                    )}

                    {done && !r.error && (
                      <button
                        onClick={() => setDraft({ patient: combo.patient, preceptor: combo.preceptor, feedback: combo.feedback })}
                        className="text-[10px] font-black uppercase tracking-widest text-[#003366] border-2 border-[#003366] rounded-xl px-3 py-2 hover:bg-[#003366] hover:text-white transition-all"
                      >
                        Usar esta combinação
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <AdminPlantaoLimit />

      {saved !== null && <AdminFreeSim models={saved} />}
    </div>
  );
};

export default AdminAiModels;
