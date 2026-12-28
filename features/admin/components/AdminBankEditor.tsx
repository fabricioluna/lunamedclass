import React, { useState } from 'react';
import { AlertTriangle, ImagePlus, Plus, X } from 'lucide-react';
import { BankDifficulty, BankQuestion, BankQuestionType, BankReference, SubareaConhecimento } from '../../../types';
import { BANK_DIFFICULTIES, BANK_TYPES, findSimilar, publishProblems } from '../../../utils/questionBank';
import { compressImage } from '../../../utils/imageCompression';
import { uploadFile } from '../../../services/storageService';
import SubareaSelect from './SubareaSelect';

interface AdminBankEditorProps {
  initial: BankQuestion;
  isNew: boolean;
  others: BankQuestion[];
  subareas: SubareaConhecimento[];
  reviewerId: string;
  onSave: (question: BankQuestion) => Promise<void>;
  onClose: () => void;
}

const REVIEW_CHECKS = [
  'Conferi o gabarito e os números na fonte citada.',
  'As alternativas erradas estão mesmo erradas, e só uma está certa.',
  'A questão é original: não copia nem adapta de perto uma prova existente.',
];

const FIELD = 'mt-1 w-full p-3 bg-gray-50 rounded-xl text-sm font-medium border outline-none focus:border-[#003366]';
const LABEL = 'block text-xs font-bold text-gray-600';

const AdminBankEditor: React.FC<AdminBankEditorProps> = ({ initial, isNew, others, subareas, reviewerId, onSave, onClose }) => {
  const [draft, setDraft] = useState<BankQuestion>(() => ({
    ...initial, references: initial.references.length > 0 ? initial.references : [{ text: '', year: null }],
  }));
  const [checks, setChecks] = useState<boolean[]>(REVIEW_CHECKS.map(() => false));
  const [changesMeaning, setChangesMeaning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const wasPublished = initial.status === 'published';
  const problems = publishProblems(draft, subareas);
  const similar = findSimilar(draft.id, draft.q, others);
  const canPublish = problems.length === 0 && checks.every(Boolean);

  const patch = (fields: Partial<BankQuestion>) => setDraft((d) => ({ ...d, ...fields }));
  const patchList = (field: 'options' | 'optionNotes', index: number, value: string) =>
    setDraft((d) => ({ ...d, [field]: d[field].map((v, i) => (i === index ? value : v)) }));
  const patchReference = (index: number, fields: Partial<BankReference>) =>
    setDraft((d) => ({ ...d, references: d.references.map((r, i) => (i === index ? { ...r, ...fields } : r)) }));

  const handleImage = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const image = await compressImage(file);
      // Pasta de materiais: as regras do Storage já deixam o admin gravar lá e só ele apagar.
      const url = await uploadFile(`materials/banco/${image.hash}`, new File([image.blob], image.hash, { type: image.contentType }));
      patch({ image: url });
    } catch (e) {
      console.error('Erro ao enviar a imagem:', e);
      setError('Não foi possível enviar a imagem. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const save = async (status: BankQuestion['status']) => {
    const now = Date.now();
    setBusy(true);
    setError('');
    try {
      await onSave({
        ...draft,
        optionNotes: draft.optionNotes.map((n, i) => (i === draft.answer ? '' : n)),
        references: draft.references.filter((r) => r.text.trim()),
        status,
        version: changesMeaning ? initial.version + 1 : initial.version,
        updatedAt: now,
        ...(status === 'published' ? { reviewedBy: reviewerId, reviewedAt: now } : {}),
      });
      onClose();
    } catch (e) {
      console.error('Erro ao gravar a questão:', e);
      setError('Não foi possível gravar agora. O que você escreveu continua aqui: tente de novo.');
      setBusy(false);
    }
  };

  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-black text-[#003366]">{isNew ? 'Nova questão' : wasPublished ? 'Corrigir questão publicada' : 'Revisar questão'}</h2>
        <button onClick={onClose} aria-label="Fechar sem gravar" className="p-2 rounded-xl text-gray-500 hover:bg-gray-100"><X size={20} /></button>
      </div>

      {draft.aiAssisted && (
        <p className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 leading-relaxed">
          <strong>Escrita pela IA.</strong> Ela pode errar gabarito, dose e até citar um documento que não existe. Abra a fonte e confira antes de publicar.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className={LABEL}>Subárea
          <SubareaSelect value={draft.subareaId} subareas={subareas} emptyLabel="Escolha..." label="Subárea" className={FIELD}
            onChange={(id) => patch({ subareaId: id, areaId: subareas.find((s) => s.id === id)?.areaId ?? '' })} />
        </label>
        <label className={LABEL}>Tema<input value={draft.theme} onChange={(e) => patch({ theme: e.target.value })} placeholder="Ex.: Pré-eclâmpsia" className={FIELD} /></label>
        <label className={LABEL}>Tipo
          <select value={draft.type} onChange={(e) => patch({ type: e.target.value as BankQuestionType })} className={FIELD}>
            {BANK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className={LABEL}>Dificuldade
          <select value={draft.difficulty} onChange={(e) => patch({ difficulty: Number(e.target.value) as BankDifficulty })} className={FIELD}>
            {BANK_DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
      </div>

      <div>
        <label className={LABEL}>Enunciado<textarea value={draft.q} onChange={(e) => patch({ q: e.target.value })} rows={6} className={FIELD} /></label>
        {similar && (
          <p className="mt-2 text-xs text-amber-700 font-bold flex gap-2"><AlertTriangle size={14} className="shrink-0 mt-0.5" /> Parecida com outra já cadastrada: "{similar.q.slice(0, 140)}..."</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {draft.image && <img src={draft.image} alt="Imagem da questão" className="h-28 rounded-xl border object-contain bg-gray-50" />}
        <label className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gray-100 text-[#003366] text-xs font-black cursor-pointer hover:bg-gray-200">
          <ImagePlus size={16} /> {draft.image ? 'Trocar imagem' : 'Adicionar imagem'}
          <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { void handleImage(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {draft.image && <button onClick={() => patch({ image: undefined })} className="text-xs font-bold text-red-600 hover:underline">Tirar imagem</button>}
      </div>

      <fieldset className="min-w-0">
        <legend className="text-xs font-bold text-gray-600 mb-2">Alternativas (marque a correta e explique as erradas)</legend>
        <div className="space-y-3">
          {draft.options.map((option, i) => {
            const letter = String.fromCharCode(65 + i);
            const isAnswer = draft.answer === i;
            return (
              <div key={i} className={`p-4 rounded-2xl border-2 ${isAnswer ? 'border-green-400 bg-green-50/50' : 'border-gray-100'}`}>
                <div className="flex items-center gap-3">
                  <input type="radio" name="bank-answer" checked={isAnswer} onChange={() => patch({ answer: i })} aria-label={`Alternativa ${letter} é a correta`} className="w-5 h-5 accent-green-600 shrink-0" />
                  <span className="font-black text-[#003366]">{letter}</span>
                  <input value={option} onChange={(e) => patchList('options', i, e.target.value)} aria-label={`Texto da alternativa ${letter}`} className="flex-grow min-w-0 p-3 bg-white rounded-xl text-sm font-medium border outline-none focus:border-[#003366]" />
                </div>
                {!isAnswer && (
                  <textarea value={draft.optionNotes[i] ?? ''} onChange={(e) => patchList('optionNotes', i, e.target.value)} rows={2} placeholder="Por que está errada" aria-label={`Por que a alternativa ${letter} está errada`} className={FIELD} />
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <label className={LABEL}>Por que a correta está certa<textarea value={draft.explanation} onChange={(e) => patch({ explanation: e.target.value })} rows={4} className={FIELD} /></label>

      <fieldset className="min-w-0">
        <legend className="text-xs font-bold text-gray-600 mb-2">Referências</legend>
        <div className="space-y-2">
          {draft.references.map((r, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_100px_1fr]">
              <input value={r.text} onChange={(e) => patchReference(i, { text: e.target.value })} placeholder="Órgão ou sociedade e título" aria-label="Referência" className={FIELD} />
              <input value={r.year ?? ''} onChange={(e) => { const year = Number(e.target.value.replace(/\D/g, '').slice(0, 4)); patchReference(i, { year: year || null }); }} inputMode="numeric" placeholder="Ano" aria-label="Ano da referência" className={FIELD} />
              <input value={r.url ?? ''} onChange={(e) => patchReference(i, { url: e.target.value.trim() || undefined })} type="url" placeholder="Link (opcional)" aria-label="Link da referência" className={FIELD} />
            </div>
          ))}
        </div>
        <button onClick={() => patch({ references: [...draft.references, { text: '', year: null }] })} className="mt-2 inline-flex items-center gap-1 text-xs font-black text-[#003366] hover:text-[#8a6500]"><Plus size={14} /> Outra referência</button>
      </fieldset>

      <fieldset className="min-w-0 bg-gray-50 rounded-2xl p-5 space-y-3">
        <legend className="sr-only">Conferência antes de publicar</legend>
        <p className="text-sm font-black text-[#003366]">Conferência antes de publicar</p>
        {REVIEW_CHECKS.map((text, i) => (
          <label key={text} className="flex items-start gap-3 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={checks[i]} onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))} className="mt-0.5 w-5 h-5 accent-[#003366] shrink-0" /> {text}
          </label>
        ))}
        {wasPublished && (
          <label className="flex items-start gap-3 text-sm text-gray-700 cursor-pointer border-t pt-3">
            <input type="checkbox" checked={changesMeaning} onChange={(e) => setChangesMeaning(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#003366] shrink-0" />
            A correção mudou o gabarito ou o sentido. Quem já respondeu volta a vê-la como inédita.
          </label>
        )}
        {problems.length > 0 && (
          <ul className="text-xs font-bold text-amber-700 list-disc pl-5 space-y-1">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
      </fieldset>

      {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={() => void save('published')} disabled={!canPublish || busy} className="px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black hover:bg-[#D4A017] transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
          {busy ? 'Aguarde...' : wasPublished ? 'Publicar correção' : 'Publicar para os VIPs'}
        </button>
        <button onClick={() => void save('draft')} disabled={busy} className="px-6 py-4 rounded-xl bg-gray-100 text-[#003366] text-sm font-black hover:bg-gray-200 disabled:opacity-40">
          {wasPublished ? 'Tirar do ar e guardar como rascunho' : 'Guardar rascunho'}
        </button>
      </div>
    </section>
  );
};

export default AdminBankEditor;
