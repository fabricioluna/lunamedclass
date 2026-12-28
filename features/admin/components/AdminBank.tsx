import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { BankQuestion, BankQuestionStatus, SubareaConhecimento } from '../../../types';
import { useAuth } from '../../../contexts/AuthContext';
import { deleteBankQuestion, newBankQuestionId, saveBankQuestions, subscribeToBankQuestions } from '../../../services/bankService';
import { AREAS_CONHECIMENTO } from '../../../utils/classification';
import { BANK_DIFFICULTIES, BANK_TYPES, emptyBankQuestion } from '../../../utils/questionBank';
import AdminBankDrafts from './AdminBankDrafts';
import AdminBankEditor from './AdminBankEditor';

interface AdminBankProps {
  subareas: SubareaConhecimento[];
}

const STATUS: { id: BankQuestionStatus; label: string; empty: string }[] = [
  { id: 'draft', label: 'Para revisar', empty: 'Nenhum rascunho esperando revisão.' },
  { id: 'published', label: 'Publicadas', empty: 'Nenhuma questão publicada ainda.' },
  { id: 'suspended', label: 'Suspensas', empty: 'Nenhuma questão suspensa.' },
];
const PAGE_SIZE = 30;

const AdminBank: React.FC<AdminBankProps> = ({ subareas }) => {
  const { currentUser } = useAuth();
  const [questions, setQuestions] = useState<BankQuestion[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<BankQuestionStatus>('draft');
  const [areaId, setAreaId] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [editing, setEditing] = useState<{ question: BankQuestion; isNew: boolean } | null>(null);

  useEffect(() => subscribeToBankQuestions(setQuestions, () => setLoadError(true)), []);

  const all = useMemo(() => questions ?? [], [questions]);
  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return all.filter((q) => q.status === status && (!areaId || q.areaId === areaId)
      && (!term || `${q.theme} ${q.q}`.toLocaleLowerCase('pt-BR').includes(term)))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [all, status, areaId, search]);

  const attempt = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      console.error('Erro ao alterar a questão:', error);
      alert('Não foi possível gravar agora. Tente de novo.');
    }
  };

  if (loadError) {
    return <p role="alert" className="bg-white p-8 rounded-3xl border text-sm font-bold text-red-600">Não foi possível abrir o banco. Se as regras novas do Firestore ainda não foram publicadas no Firebase, este é o motivo.</p>;
  }

  if (editing) {
    return (
      <AdminBankEditor
        key={editing.question.id}
        initial={editing.question}
        isNew={editing.isNew}
        others={all}
        subareas={subareas}
        reviewerId={currentUser?.uid ?? ''}
        onSave={(q) => saveBankQuestions([q])}
        onClose={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-grow">
          <h2 className="text-xl font-black text-[#003366]">Banco de questões VIP</h2>
          <p className="mt-1 text-sm text-gray-600">Separado das questões das disciplinas. O aluno só vê o que você revisou e publicou.</p>
        </div>
        <button onClick={() => setEditing({ question: emptyBankQuestion(newBankQuestionId(), Date.now()), isNew: true })} className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black hover:bg-[#D4A017] transition-colors">
          <Plus size={16} /> Escrever questão
        </button>
      </div>

      <AdminBankDrafts questions={all} subareas={subareas} />

      <section className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap gap-2 mb-4">
          {STATUS.map((s) => (
            <button key={s.id} aria-pressed={status === s.id} onClick={() => { setStatus(s.id); setLimit(PAGE_SIZE); }} className={`px-4 py-2 rounded-full text-xs font-bold border-2 ${status === s.id ? 'bg-[#003366] border-[#003366] text-white' : 'border-gray-200 text-gray-600 hover:border-[#003366]'}`}>
              {s.label} ({all.filter((q) => q.status === s.id).length})
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Filtrar por área" className="p-3 bg-gray-50 border rounded-xl text-sm font-bold max-w-full">
            <option value="">Todas as áreas</option>
            {AREAS_CONHECIMENTO.map((a) => <option key={a.id} value={a.id}>{a.label} ({all.filter((q) => q.areaId === a.id && q.status === status).length})</option>)}
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar no tema ou enunciado" aria-label="Buscar questão" className="flex-grow min-w-0 p-3 bg-gray-50 border rounded-xl text-sm" />
        </div>

        {questions === null ? <p className="py-6 text-sm text-gray-500">Abrindo...</p>
          : visible.length === 0 ? <p className="py-6 text-sm text-gray-500">{search || areaId ? 'Nada com estes filtros.' : STATUS.find((s) => s.id === status)?.empty}</p>
          : (
            <ul className="divide-y divide-gray-100">
              {visible.slice(0, limit).map((q) => (
                <li key={q.id} className="py-4 flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-grow min-w-0">
                    <p className="text-sm text-gray-800 leading-snug line-clamp-2">{q.q || 'Sem enunciado'}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {[subareas.find((s) => s.id === q.subareaId)?.label ?? 'Sem subárea', q.theme, BANK_TYPES.find((t) => t.id === q.type)?.label,
                        BANK_DIFFICULTIES.find((d) => d.id === q.difficulty)?.label, q.aiAssisted && 'rascunho da IA'].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="shrink-0 flex gap-4 text-xs font-black">
                    <button onClick={() => setEditing({ question: q, isNew: false })} className="text-[#003366] hover:text-[#8a6500]">{q.status === 'published' ? 'Corrigir' : 'Revisar'}</button>
                    {q.status === 'published' && (
                      <button onClick={() => void attempt(() => saveBankQuestions([{ ...q, status: 'suspended', updatedAt: Date.now() }]))} className="text-amber-700 hover:underline">Suspender</button>
                    )}
                    {q.status !== 'published' && (
                      <button onClick={() => { if (confirm('Apagar esta questão? Não dá para desfazer.')) void attempt(() => deleteBankQuestion(q.id)); }} className="text-red-600 hover:underline">Apagar</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        {visible.length > limit && <button onClick={() => setLimit(limit + PAGE_SIZE)} className="mt-4 text-sm font-black text-[#003366] hover:text-[#8a6500]">Mostrar mais</button>}
      </section>
    </div>
  );
};

export default AdminBank;
