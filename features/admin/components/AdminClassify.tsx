import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { Question, SimulationInfo, SubareaConhecimento } from '../../../types';
import {
  AREAS_CONHECIMENTO, classificationFields, groupForReview, isClassified, parseDrafts, SUGGESTION_BATCH_SIZE, toDraft,
  type ClassificationDrafts, type ReviewGroup,
} from '../../../utils/classification';
import { formatBrl } from '../../../utils/aiModels';
import { suggestClassification } from '../../../services/classificationService';
import { saveClassifications } from '../../../services/questionsService';
import SubareaSelect from './SubareaSelect';

interface AdminClassifyProps {
  questions: Question[];
  disciplines: SimulationInfo[];
  subareas: SubareaConhecimento[];
}

// As sugestões custam dinheiro: ficam guardadas neste navegador até serem gravadas, para não se
// perderem se o admin trocar de aba ou fechar a página no meio da conferência.
const DRAFTS_KEY = 'admin_classification_drafts';
const readDrafts = () => parseDrafts(localStorage.getItem(DRAFTS_KEY));

const AdminClassify: React.FC<AdminClassifyProps> = ({ questions, disciplines, subareas }) => {
  const [disciplineId, setDisciplineId] = useState('');
  const [drafts, setDrafts] = useState<ClassificationDrafts>(readDrafts);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [savingKey, setSavingKey] = useState('');
  const [costUsd, setCostUsd] = useState(0);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const stopRequested = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
    } catch (error) {
      console.warn('Sugestões não puderam ser guardadas neste navegador:', error);
    }
  }, [drafts]);

  // Sair da aba interrompe os próximos lotes, para não gastar com uma tela que ninguém está vendo.
  useEffect(() => {
    stopRequested.current = false;
    return () => { stopRequested.current = true; };
  }, []);

  const pending = useMemo(() => questions.filter((q) => q.firebaseId && !isClassified(q, subareas)), [questions, subareas]);

  const disciplineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    pending.forEach((q) => counts.set(q.disciplineId, (counts.get(q.disciplineId) ?? 0) + 1));
    return [...counts].map(([id, count]) => ({ id, count, title: disciplines.find((d) => d.id === id)?.title ?? id }))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  }, [pending, disciplines]);

  const ofDiscipline = useMemo(() => pending.filter((q) => q.disciplineId === disciplineId), [pending, disciplineId]);
  const withoutSuggestion = ofDiscipline.filter((q) => !drafts[q.firebaseId!]);
  const groups = groupForReview(ofDiscipline, drafts, subareas);
  const classifiedCount = questions.length - pending.length;

  const handleSuggest = async () => {
    const queue = withoutSuggestion;
    const title = disciplines.find((d) => d.id === disciplineId)?.title ?? '';
    stopRequested.current = false;
    setMessage(null);
    setProgress({ done: 0, total: queue.length });
    let unanswered = 0;
    try {
      for (let i = 0; i < queue.length && !stopRequested.current; i += SUGGESTION_BATCH_SIZE) {
        const batch = queue.slice(i, i + SUGGESTION_BATCH_SIZE);
        const result = await suggestClassification(batch, title, subareas);
        const fresh: ClassificationDrafts = {};
        batch.forEach((q, j) => {
          const suggestion = result.suggestions[j];
          if (suggestion) fresh[q.firebaseId!] = toDraft(suggestion);
          else unanswered += 1;
        });
        setDrafts((prev) => ({ ...prev, ...fresh }));
        setCostUsd((prev) => prev + result.costUsd);
        setProgress({ done: Math.min(i + batch.length, queue.length), total: queue.length });
      }
      if (unanswered > 0) setMessage({ text: `A IA deixou ${unanswered} questões sem resposta. Peça as sugestões de novo para completar.`, isError: false });
    } catch (error) {
      console.error('Erro ao pedir sugestões:', error);
      const detail = error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'A IA demorou demais.';
      setMessage({ text: `${detail} O que já foi sugerido está abaixo; peça de novo para continuar.`, isError: true });
    } finally {
      setProgress(null);
    }
  };

  const setChosen = (firebaseId: string, subareaId: string) =>
    setDrafts((prev) => ({ ...prev, [firebaseId]: { ...prev[firebaseId], chosen: subareaId || null } }));

  const readyEntries = (group: ReviewGroup) => group.questions.flatMap((q) => {
    const { areaConhecimentoId, subareaConhecimentoId } = classificationFields(subareas, drafts[q.firebaseId!].chosen);
    return areaConhecimentoId && subareaConhecimentoId ? [{ firebaseId: q.firebaseId!, areaConhecimentoId, subareaConhecimentoId }] : [];
  });

  const handleSave = async (group: ReviewGroup) => {
    const entries = readyEntries(group);
    setSavingKey(group.key);
    setMessage(null);
    try {
      await saveClassifications(entries);
      const saved = new Set(entries.map((e) => e.firebaseId));
      setDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !saved.has(id))));
      setMessage({ text: `${entries.length} questões classificadas.`, isError: false });
    } catch (error) {
      console.error('Erro ao gravar classificação:', error);
      setMessage({ text: 'Não foi possível gravar agora. Nada se perdeu: tente de novo.', isError: true });
    } finally {
      setSavingKey('');
    }
  };

  const groupTitle = (group: ReviewGroup) => {
    if (group.doubtful) return 'A IA ficou em dúvida';
    const subarea = subareas.find((s) => s.id === group.subareaId);
    return `${AREAS_CONHECIMENTO.find((a) => a.id === subarea?.areaId)?.label} › ${subarea?.label}`;
  };

  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 mb-8">
      <div className="flex items-center gap-3 mb-6 border-b border-gray-100 pb-6">
        <div className="p-3 bg-[#003366]/10 text-[#003366] rounded-xl"><Sparkles size={24} /></div>
        <div>
          <h2 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Classificar questões</h2>
          <p className="text-xs text-gray-500 font-medium">
            {classifiedCount} de {questions.length} questões classificadas. A IA sugere, você confere e só então grava.
          </p>
        </div>
      </div>

      {pending.length === 0 ? (
        <p className="text-sm font-bold text-gray-500 py-4">Nenhuma questão sem classificação.</p>
      ) : (
        <div className="flex flex-col md:flex-row gap-3">
          <select
            value={disciplineId}
            onChange={(e) => { setDisciplineId(e.target.value); setMessage(null); }}
            disabled={progress !== null}
            aria-label="Disciplina para classificar"
            className="flex-1 min-w-0 p-4 bg-gray-50 rounded-xl font-bold text-sm border focus:border-[#003366] outline-none disabled:opacity-50"
          >
            <option value="">Escolha a disciplina...</option>
            {disciplineOptions.map((d) => <option key={d.id} value={d.id}>{d.title} ({d.count} sem classificação)</option>)}
          </select>
          {progress ? (
            <button onClick={() => { stopRequested.current = true; }} className="flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-gray-100 text-[#003366] font-black text-xs hover:bg-gray-200">
              <Loader2 size={16} className="animate-spin" /> {progress.done} de {progress.total}. Parar
            </button>
          ) : (
            <button
              onClick={() => void handleSuggest()}
              disabled={withoutSuggestion.length === 0 || savingKey !== ''}
              className="px-6 py-4 rounded-xl bg-[#003366] text-white font-black text-xs hover:bg-[#D4A017] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {disciplineId && withoutSuggestion.length === 0 ? 'Sugestões prontas' : `Pedir sugestões à IA${withoutSuggestion.length > 0 ? ` (${withoutSuggestion.length})` : ''}`}
            </button>
          )}
        </div>
      )}

      {message && (
        <p role="status" className={`mt-4 text-sm font-bold ${message.isError ? 'text-red-600' : 'text-[#003366]'}`}>{message.text}</p>
      )}
      {costUsd > 0 && <p className="mt-2 text-xs text-gray-500">Custo das sugestões desde que você abriu esta aba: {formatBrl(costUsd)}</p>}

      <div className="mt-6 space-y-3">
        {groups.map((group) => {
          const ready = readyEntries(group).length;
          return (
            <details key={group.key} className={`rounded-2xl border ${group.doubtful ? 'border-amber-300 bg-amber-50/40' : 'border-gray-100'}`}>
              <summary className="p-5 cursor-pointer font-black text-sm text-[#003366]">
                {group.doubtful && <AlertTriangle size={16} className="inline mr-2 -mt-1 text-amber-600" />}
                {groupTitle(group)} <span className="text-gray-500 font-bold">({group.questions.length})</span>
              </summary>
              <div className="px-4 pb-4 space-y-2">
                {group.questions.map((q) => (
                  <div key={q.firebaseId} className="bg-white border border-gray-100 rounded-xl p-4 grid gap-3 md:grid-cols-[1fr_260px] md:items-center">
                    <div className="min-w-0">
                      <p className="text-sm text-gray-700 leading-snug">{q.q}</p>
                      <p className="text-xs text-gray-500 mt-1">Resposta: {q.options[q.answer]} · Tema: {q.theme}</p>
                    </div>
                    <SubareaSelect
                      value={drafts[q.firebaseId!].chosen ?? ''}
                      onChange={(id) => setChosen(q.firebaseId!, id)}
                      subareas={subareas}
                      emptyLabel="Deixar sem classificação"
                      label="Subárea da questão"
                      className="w-full p-3 bg-gray-50 rounded-xl font-bold text-xs border focus:border-[#003366] outline-none"
                    />
                  </div>
                ))}
                <button
                  onClick={() => void handleSave(group)}
                  disabled={ready === 0 || savingKey !== ''}
                  className="w-full md:w-auto px-6 py-3 rounded-xl bg-[#003366] text-white font-black text-xs hover:bg-[#D4A017] transition-colors disabled:opacity-40"
                >
                  {savingKey === group.key ? 'Gravando...' : `Gravar estas ${ready}`}
                </button>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
};

export default AdminClassify;
