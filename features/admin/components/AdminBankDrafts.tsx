import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { BankDifficulty, BankQuestion, BankQuestionType, SubareaConhecimento } from '../../../types';
import { AREAS_CONHECIMENTO } from '../../../utils/classification';
import { BANK_DIFFICULTIES, BANK_TYPES, emptyBankQuestion } from '../../../utils/questionBank';
import { formatBrl } from '../../../utils/aiModels';
import { requestBankDrafts } from '../../../services/bankDraftService';
import { newBankQuestionId, saveBankQuestions } from '../../../services/bankService';
import SubareaSelect from './SubareaSelect';

interface AdminBankDraftsProps {
  questions: BankQuestion[];
  subareas: SubareaConhecimento[];
}

const FIELD = 'mt-1 w-full p-3 bg-gray-50 rounded-xl text-sm font-medium border outline-none focus:border-[#003366]';
const LABEL = 'block text-xs font-bold text-gray-600';

const AdminBankDrafts: React.FC<AdminBankDraftsProps> = ({ questions, subareas }) => {
  const [subareaId, setSubareaId] = useState('');
  const [theme, setTheme] = useState('');
  const [type, setType] = useState<BankQuestionType>('diagnosis');
  const [difficulty, setDifficulty] = useState<BankDifficulty>(2);
  const [count, setCount] = useState(3);
  const [source, setSource] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [costUsd, setCostUsd] = useState(0);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const subarea = subareas.find((s) => s.id === subareaId);

  const handleGenerate = async () => {
    if (!subarea) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await requestBankDrafts({
        area: AREAS_CONHECIMENTO.find((a) => a.id === subarea.areaId)?.label ?? '', subarea: subarea.label,
        theme, type, difficulty, count, source,
        avoid: questions.filter((q) => q.subareaId === subarea.id).map((q) => q.q).slice(-40),
      });
      setCostUsd((c) => c + result.costUsd);
      if (result.drafts.length === 0) {
        setMessage({ text: 'A IA não entregou nenhuma questão no formato certo. Tente de novo.', isError: true });
        return;
      }
      const now = Date.now();
      await saveBankQuestions(result.drafts.map((d, i) => ({
        ...emptyBankQuestion(newBankQuestionId(), now + i), ...d, theme: d.theme || theme,
        areaId: subarea.areaId, subareaId: subarea.id, type, difficulty, aiAssisted: true,
      })));
      setMessage({ text: `${result.drafts.length} ${result.drafts.length === 1 ? 'rascunho criado' : 'rascunhos criados'}. Agora falta você revisar, na lista abaixo.`, isError: false });
    } catch (error) {
      console.error('Erro ao rascunhar questões:', error);
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      setMessage({ text: isTimeout ? 'A IA demorou demais. Peça menos questões por vez.' : error instanceof Error ? error.message : 'Não foi possível agora.', isError: true });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <details className="bg-white rounded-3xl shadow-sm border border-gray-100">
      <summary className="p-6 cursor-pointer text-lg font-black text-[#003366]"><Sparkles size={18} className="inline mr-2 -mt-1" />Rascunhar questões com a IA</summary>
      <div className="px-6 pb-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className={LABEL}>Subárea<SubareaSelect value={subareaId} onChange={setSubareaId} subareas={subareas} emptyLabel="Escolha..." label="Subárea do rascunho" className={FIELD} /></label>
          <label className={LABEL}>Tema<input value={theme} onChange={(e) => setTheme(e.target.value)} maxLength={200} placeholder="Ex.: Infarto com supra de ST" className={FIELD} /></label>
          <label className={LABEL}>Tipo
            <select value={type} onChange={(e) => setType(e.target.value as BankQuestionType)} className={FIELD}>{BANK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className={LABEL}>Dificuldade
              <select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value) as BankDifficulty)} className={FIELD}>{BANK_DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
            </label>
            <label className={LABEL}>Quantas
              <select value={count} onChange={(e) => setCount(Number(e.target.value))} className={FIELD}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
          </div>
        </div>
        <label className={LABEL}>
          Trecho da diretriz (recomendado)
          <textarea value={source} onChange={(e) => setSource(e.target.value)} maxLength={12000} rows={4} placeholder="Cole aqui o texto oficial. A IA tira o gabarito e os números daqui, em vez de confiar na memória." className={FIELD} />
        </label>
        <button onClick={() => void handleGenerate()} disabled={!subarea || !theme.trim() || isBusy} className="inline-flex items-center gap-2 px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black hover:bg-[#D4A017] transition-colors disabled:opacity-40">
          {isBusy && <Loader2 size={16} className="animate-spin" />} {isBusy ? 'Escrevendo, pode levar 2 minutos...' : 'Criar rascunhos'}
        </button>
        {message && <p role="status" className={`text-sm font-bold ${message.isError ? 'text-red-600' : 'text-green-700'}`}>{message.text}</p>}
        {costUsd > 0 && <p className="text-xs text-gray-500">Custo desde que você abriu esta aba: {formatBrl(costUsd)}</p>}
      </div>
    </details>
  );
};

export default AdminBankDrafts;
