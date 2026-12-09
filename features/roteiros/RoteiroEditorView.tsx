import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Plus, Trash2, Loader2, ImagePlus, PenLine, X, ChevronUp, ChevronDown, Check, AlertTriangle, ArrowLeft,
  Layers, Brain, Users, Globe2, BookCopy, Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  addSection, deleteSection, getRoteiro, listSections, saveRoteiro, saveSection,
} from '../../services/roteirosService';
import { listMyImages } from '../../services/roteiroImagesService';
import { listMyBankEntries, removeFromPublicBank, shareToPublicBank } from '../../services/roteiroBankService';
import { publishRoteiroModel } from '../../services/roteiroModelsService';
import { countModelItems, modelFromRoteiro, publicBankEntryId } from '../../utils/roteiroCopy';
import { AI_MONTHLY_LIMIT, applyGeneratedHints, itemsNeedingHints, MAX_HINT_ITEMS_PER_CALL } from '../../utils/roteiroQuota';
import { generateRoteiroHints } from '../../services/roteiroAiService';
import { getMyAiUsage } from '../../services/aiUsageService';
import {
  emptyItem, estimateBytes, SECTION_SAFE_BYTES,
  type Mark, type Roteiro, type RoteiroImage as RoteiroImageRecord, type RoteiroItem, type RoteiroSection,
} from '../../utils/roteiro';
import VipOnly from './VipOnly';
import HintTypesPicker, { HintTypesDatalist } from './HintTypesPicker';
import { AREAS, areaOf, hintTypesListId } from '../../utils/roteiroArea';
import RoteiroClassPicker from './RoteiroClassPicker';
import { useData } from '../../contexts/DataContext';
import { disciplineLabel } from '../../utils/roteiroClass';
import ImageBankPanel from './ImageBankPanel';
import { useRoteiroImageUrl } from './useRoteiroImageUrl';
import PhotoWithMarks from '../../components/roteiro/PhotoWithMarks';
import MarkEditor from './MarkEditor';

// /roteiros/:roteiroId — montar o roteiro (item 6.26, Fase 2). Salva sozinho: cada seção é um
// documento e só a seção alterada é regravada, ~1 s depois da última mudança.

type SaveState = 'saved' | 'pending' | 'saving' | 'error';
const SAVE_DELAY_MS = 1000;

const MarkEditorForImage: React.FC<{
  image: RoteiroImageRecord; marks: Mark[]; title: string; onSave: (m: Mark[]) => void; onClose: () => void;
}> = ({ image, marks, title, onSave, onClose }) => {
  const { url, failed } = useRoteiroImageUrl(image.storagePath);
  if (failed) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
        <p className="bg-white rounded-xl p-6 font-bold text-sm text-red-700">Não foi possível abrir a foto.</p>
      </div>
    );
  }
  if (!url) return <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center"><Loader2 className="animate-spin text-white" /></div>;
  return (
    <MarkEditor imageUrl={url} imageWidth={image.width} imageHeight={image.height} initialMarks={marks} title={title} onSave={onSave} onClose={onClose} />
  );
};

// Miniatura sem distorcer: foto em pé fica em pé, com as marcações no lugar.
const RoteiroThumb: React.FC<{ image: RoteiroImageRecord; marks: Mark[] }> = ({ image, marks }) => {
  const { url } = useRoteiroImageUrl(image.storagePath);
  if (!url) return <div className="absolute inset-0 animate-pulse bg-white/10" />;
  return <PhotoWithMarks url={url} width={image.width} height={image.height} marks={marks} className="absolute inset-0" />;
};

const RoteiroEditor: React.FC = () => {
  const { roteiroId } = useParams();
  const navigate = useNavigate();
  const { currentUser, userProfile, isAdmin } = useAuth();
  const { disciplines } = useData();
  const [roteiro, setRoteiro] = useState<Roteiro | null>(null);
  const [sections, setSections] = useState<RoteiroSection[]>([]);
  const [images, setImages] = useState<Map<string, RoteiroImageRecord>>(new Map());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [picker, setPicker] = useState<{ itemId: string } | null>(null);
  const [marking, setMarking] = useState<{ itemId: string; imageIndex: number } | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [bankEntries, setBankEntries] = useState<Map<string, string>>(new Map()); // entrada do banco público → nome publicado
  const [aiUsage, setAiUsage] = useState<number | null>(null);
  const [hinting, setHinting] = useState(false);
  const [hintMessage, setHintMessage] = useState('');

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pendingTasks = useRef(new Map<string, () => Promise<unknown>>());

  useEffect(() => {
    if (!roteiroId || !currentUser) return;
    (async () => {
      try {
        const r = await getRoteiro(roteiroId);
        if (!r) { setLoadError('Roteiro não encontrado.'); return; }
        // Roteiro da turma (Fase 4): colega só estuda e duplica; edição é do dono.
        if (r.ownerId !== currentUser.uid) { navigate(`/roteiros/${r.id}/estudar`, { replace: true }); return; }
        const [secs, imgs, entries] = await Promise.all([
          listSections(r), listMyImages(currentUser.uid), listMyBankEntries(currentUser.uid, r.id).catch(() => []),
        ]);
        setBankEntries(new Map(entries.map((e) => [e.id, e.answer])));
        setRoteiro(r);
        setSections(secs);
        setActiveId(secs[0]?.id ?? null);
        setImages(new Map(imgs.map((i) => [i.id, i])));
      } catch (err) {
        console.error('Erro ao abrir roteiro:', err);
        setLoadError('Não foi possível abrir o roteiro.');
      }
    })();
  }, [roteiroId, currentUser, navigate]);

  // Sair da página (voltar, trocar de tela) grava na hora o que ainda estava esperando o atraso.
  // Fechar a aba com algo pendente pede confirmação ao navegador.
  useEffect(() => {
    const timersMap = timers.current;
    const tasks = pendingTasks.current;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (tasks.size > 0) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      timersMap.forEach((t) => clearTimeout(t));
      timersMap.clear();
      tasks.forEach((task) => { task().catch((err) => console.error('Erro ao salvar roteiro ao sair:', err)); });
      tasks.clear();
    };
  }, []);

  const schedule = useCallback((key: string, task: () => Promise<unknown>) => {
    setSaveState('pending');
    const previous = timers.current.get(key);
    if (previous) clearTimeout(previous);
    pendingTasks.current.set(key, task);
    timers.current.set(key, setTimeout(async () => {
      timers.current.delete(key);
      pendingTasks.current.delete(key);
      setSaveState('saving');
      try {
        await task();
        if (timers.current.size === 0) setSaveState('saved');
      } catch (err) {
        console.error('Erro ao salvar roteiro:', err);
        setSaveState('error');
      }
    }, SAVE_DELAY_MS));
  }, []);

  // Grava agora o que ainda esperava o atraso (antes de abrir o estudo, que relê do banco).
  const flushPending = async () => {
    const tasks = [...pendingTasks.current.values()];
    timers.current.forEach((t) => clearTimeout(t));
    timers.current.clear();
    pendingTasks.current.clear();
    if (tasks.length === 0) return;
    setSaveState('saving');
    try {
      await Promise.all(tasks.map((task) => task()));
      setSaveState('saved');
    } catch (err) {
      console.error('Erro ao salvar roteiro:', err);
      setSaveState('error');
      throw err;
    }
  };

  const openStudy = async (query: string) => {
    try {
      await flushPending();
      navigate(`/roteiros/${roteiroId}/estudar?${query}`);
    } catch {
      alert('Não foi possível salvar as últimas alterações. Confira a conexão e tente de novo.');
    }
  };

  const updateRoteiro = (patch: Partial<Roteiro>) => {
    if (!roteiro) return;
    const next = { ...roteiro, ...patch };
    setRoteiro(next);
    schedule('roteiro', () => saveRoteiro(next));
  };

  const updateSection = (sectionId: string, change: (s: RoteiroSection) => RoteiroSection) => {
    if (!roteiro) return;
    setSections((prev) => prev.map((s) => {
      if (s.id !== sectionId) return s;
      const next = change(s);
      schedule(`secao:${sectionId}`, () => saveSection(roteiro.id, next));
      return next;
    }));
  };

  const updateItem = (sectionId: string, itemId: string, change: (i: RoteiroItem) => RoteiroItem) =>
    updateSection(sectionId, (s) => ({ ...s, items: s.items.map((i) => (i.id === itemId ? change(i) : i)) }));

  useEffect(() => {
    if (!currentUser || isAdmin) return;
    getMyAiUsage(currentUser.uid).then(setAiUsage).catch(() => setAiUsage(null));
  }, [currentUser, isAdmin]);

  // Pergunta + 3 dicas por IA para os itens da seção que estão sem nenhuma dica (Fase 6). Uma
  // chamada por seção; o que já estiver no cache compartilhado não gasta uso.
  const handleGenerateHints = async (section: RoteiroSection) => {
    if (!roteiro || !currentUser) return;
    const pending = itemsNeedingHints(section).slice(0, MAX_HINT_ITEMS_PER_CALL);
    if (pending.length === 0) return;
    if (!confirm(`Gerar pergunta e 3 dicas para ${pending.length} item(ns) sem dicas, nos tipos de cada item? Gasta no máximo 1 uso de IA. Revise o resultado — a IA pode errar.`)) return;
    setHinting(true);
    setHintMessage('');
    try {
      const { results, fromCache, generated } = await generateRoteiroHints(
        pending.map((i) => ({ answer: i.answer.trim(), hintTypes: i.hints.map((h) => h.type) })),
        { roteiroTitle: roteiro.title, sectionTitle: section.title, area: areaOf(roteiro) }
      );
      const byId = new Map(pending.map((item, k) => [item.id, results[k]]));
      updateSection(section.id, (s) => ({
        ...s,
        items: s.items.map((item) => {
          const g = byId.get(item.id);
          return g ? applyGeneratedHints(item, g) : item;
        }),
      }));
      const missed = pending.length - fromCache - generated;
      setHintMessage(`${generated} item(ns) com dicas novas${fromCache ? `, ${fromCache} do cache (sem gastar)` : ''}${missed > 0 ? `; ${missed} sem resposta da IA — tente de novo ou escreva à mão` : ''}.`);
      if (!isAdmin) getMyAiUsage(currentUser.uid).then(setAiUsage).catch(() => {});
    } catch (err) {
      setHintMessage(err instanceof Error ? err.message : 'A IA não respondeu agora.');
    } finally {
      setHinting(false);
    }
  };

  const myPeriodId = userProfile?.periodId ?? '';
  const shared = !!roteiro?.sharedPeriodId;
  const toggleShare = () => {
    if (!roteiro) return;
    if (shared) { updateRoteiro({ sharedPeriodId: '' }); return; }
    if (!myPeriodId) { alert('Escolha o seu período no topo da página antes de compartilhar com a turma.'); return; }
    if (!confirm('Compartilhar este roteiro com os alunos VIP do seu período? Eles poderão estudar e fazer uma cópia, mas não editar o seu.')) return;
    updateRoteiro({ sharedPeriodId: myPeriodId });
  };

  // Banco público: a foto (sem marcações) fica catalogada pelo nome do item, por escolha do dono.
  const togglePublicBank = async (section: RoteiroSection, item: RoteiroItem, image: RoteiroImageRecord) => {
    if (!roteiro || !currentUser) return;
    const entryId = publicBankEntryId(image.id, item.id);
    try {
      if (bankEntries.has(entryId)) {
        await removeFromPublicBank(entryId);
        setBankEntries((prev) => { const next = new Map(prev); next.delete(entryId); return next; });
        return;
      }
      if (!item.answer.trim()) { alert('Escreva o nome da estrutura antes de compartilhar a foto.'); return; }
      if (!confirm(`Compartilhar esta foto no banco público como "${item.answer.trim()}"? Todos os alunos VIP poderão usá-la (sem as suas marcações).`)) return;
      await shareToPublicBank({
        id: entryId, ownerId: currentUser.uid, imageId: image.id, storagePath: image.storagePath,
        width: image.width, height: image.height, answer: item.answer.trim().slice(0, 120),
        roteiroId: roteiro.id, roteiroTitle: roteiro.title.trim(), sectionTitle: section.title.trim(),
          area: areaOf(roteiro), periodId: roteiro.periodId ?? '', disciplineId: roteiro.disciplineId ?? '', createdAt: Date.now(),
      });
      setBankEntries((prev) => new Map(prev).set(entryId, item.answer.trim().slice(0, 120)));
    } catch (err) {
      console.error('Erro no banco público:', err);
      alert('Não foi possível atualizar o banco público agora.');
    }
  };

  // Item renomeado: as fotos dele no banco público passam a usar o nome novo. A regra não
  // permite reescrever a entrada (só criar/apagar), então apaga e cria de novo.
  const refreshBankAnswer = async (section: RoteiroSection, item: RoteiroItem) => {
    if (!roteiro || !currentUser) return;
    const answer = item.answer.trim().slice(0, 120);
    const shared = item.images.filter((ref) => {
      const published = bankEntries.get(publicBankEntryId(ref.imageId, item.id));
      return published !== undefined && published !== answer;
    });
    for (const ref of shared) {
      const image = images.get(ref.imageId);
      if (!image) continue;
      const entryId = publicBankEntryId(image.id, item.id);
      try {
        await removeFromPublicBank(entryId);
        if (!answer) {
          setBankEntries((prev) => { const next = new Map(prev); next.delete(entryId); return next; });
          continue;
        }
        await shareToPublicBank({
          id: entryId, ownerId: currentUser.uid, imageId: image.id, storagePath: image.storagePath,
          width: image.width, height: image.height, answer,
          roteiroId: roteiro.id, roteiroTitle: roteiro.title.trim(), sectionTitle: section.title.trim(),
          area: areaOf(roteiro), periodId: roteiro.periodId ?? '', disciplineId: roteiro.disciplineId ?? '', createdAt: Date.now(),
        });
        setBankEntries((prev) => new Map(prev).set(entryId, answer));
      } catch (err) {
        // Se apagou e não recriou, a foto saiu do banco: a tela mostra isso (ícone apagado).
        console.error('Erro ao atualizar o nome no banco público:', err);
        setBankEntries((prev) => { const next = new Map(prev); next.delete(entryId); return next; });
      }
    }
  };

  // Foto que sai do item (ou item apagado) sai também do banco público.
  const unpublish = (item: RoteiroItem, imageIds: string[]) => {
    imageIds.map((id) => publicBankEntryId(id, item.id)).filter((id) => bankEntries.has(id)).forEach((entryId) => {
      removeFromPublicBank(entryId)
        .then(() => setBankEntries((prev) => { const next = new Map(prev); next.delete(entryId); return next; }))
        .catch((err) => console.error('Erro ao tirar foto do banco público:', err));
    });
  };

  const removeItemImage = (section: RoteiroSection, item: RoteiroItem, imageIndex: number) => {
    const ref = item.images[imageIndex];
    if (ref) unpublish(item, [ref.imageId]);
    updateItem(section.id, item.id, (i) => ({ ...i, images: i.images.filter((_, k) => k !== imageIndex) }));
  };

  const handlePublishModel = async () => {
    if (!roteiro) return;
    const model = modelFromRoteiro(roteiro, sections, Date.now());
    if (!confirm(`Publicar "${model.title}" como modelo (${countModelItems(model)} itens, só texto, sem fotos)? Se já existir, será atualizado.`)) return;
    try {
      await flushPending();
      await publishRoteiroModel(model);
      alert('Modelo publicado. Os alunos VIP já podem começar um roteiro a partir dele.');
    } catch (err) {
      console.error('Erro ao publicar modelo:', err);
      alert('Não foi possível publicar o modelo agora.');
    }
  };

  const handleAddSection = async () => {
    if (!roteiro || !newSectionTitle.trim()) return;
    try {
      const { roteiro: next, section } = await addSection(roteiro, newSectionTitle.trim());
      setRoteiro(next);
      setSections((prev) => [...prev, section]);
      setActiveId(section.id);
      setNewSectionTitle('');
    } catch (err) {
      console.error('Erro ao criar seção:', err);
      alert('Não foi possível criar a seção. Confira se o seu VIP está ativo.');
    }
  };

  const handleDeleteSection = async (section: RoteiroSection) => {
    if (!roteiro) return;
    if (!confirm(`Apagar a seção "${section.title}" e os ${section.items.length} itens dela?`)) return;
    try {
      const next = await deleteSection(roteiro, section.id);
      setRoteiro(next);
      const rest = sections.filter((s) => s.id !== section.id);
      setSections(rest);
      setActiveId(rest[0]?.id ?? null);
    } catch (err) {
      console.error('Erro ao apagar seção:', err);
      alert('Não foi possível apagar a seção agora.');
    }
  };

  const renameSection = (section: RoteiroSection, title: string) => {
    updateSection(section.id, (s) => ({ ...s, title }));
    updateRoteiro({ sections: roteiro!.sections.map((s) => (s.id === section.id ? { ...s, title } : s)) });
  };

  if (loadError) return <p className="max-w-3xl mx-auto my-12 text-center font-bold text-red-700">{loadError}</p>;
  if (!roteiro) return <div className="py-20 flex justify-center"><Loader2 size={28} className="animate-spin text-gray-300" /></div>;

  const active = sections.find((s) => s.id === activeId) ?? null;
  const area = areaOf(roteiro);
  const areaCfg = AREAS[area];
  const activeBytes = active ? estimateBytes(active) : 0;
  const markingItem = marking && active?.items.find((i) => i.id === marking.itemId);
  const markingImageRef = markingItem?.images[marking!.imageIndex];
  const markingImage = markingImageRef ? images.get(markingImageRef.imageId) : undefined;

  const saveLabel: Record<SaveState, React.ReactNode> = {
    saved: <><Check size={12} /> Salvo</>,
    pending: <>Alterações não salvas…</>,
    saving: <><Loader2 size={12} className="animate-spin" /> Salvando…</>,
    error: <><AlertTriangle size={12} /> Erro ao salvar — confira a conexão</>,
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/roteiros')} className="p-2 rounded-xl bg-white border text-[#003366]" title="Meus roteiros"><ArrowLeft size={18} /></button>
        <input
          value={roteiro.title}
          onChange={(e) => updateRoteiro({ title: e.target.value })}
          maxLength={80}
          className="flex-1 min-w-0 text-2xl font-black text-[#003366] uppercase tracking-tighter bg-transparent outline-none border-b-2 border-transparent focus:border-[#D4A017]"
        />
        <span className={`flex items-center gap-1 text-[10px] font-black uppercase tracking-widest shrink-0 ${saveState === 'error' ? 'text-red-600' : 'text-gray-400'}`}>
          {saveLabel[saveState]}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => openStudy(`modo=camadas${activeId ? `&secao=${activeId}` : ''}`)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] hover:text-[#003366]"
        >
          <Layers size={16} /> Estudar por camadas
        </button>
        <button
          onClick={() => openStudy(`modo=flashcards&secao=${activeId ?? 'todas'}`)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4A017] text-[#003366] text-[10px] font-black uppercase tracking-widest hover:bg-[#003366] hover:text-white"
        >
          <Brain size={16} /> Flashcards
        </button>
        <button
          onClick={toggleShare}
          title="Alunos VIP do seu período podem estudar e copiar (não editam o seu)"
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 ${shared ? 'bg-green-50 border-green-500 text-green-700' : 'bg-white border-gray-200 text-[#003366] hover:border-[#D4A017]'}`}
        >
          <Users size={16} /> {shared ? 'Compartilhado com a turma' : 'Compartilhar com a turma'}
        </button>
        {isAdmin && (
          <button onClick={handlePublishModel} className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white border-2 border-gray-200 text-[#003366] text-[10px] font-black uppercase tracking-widest hover:border-[#D4A017]">
            <BookCopy size={16} /> Publicar como modelo
          </button>
        )}
      </div>
      {shared && roteiro.sharedPeriodId !== myPeriodId && (
        <p className="text-xs font-bold text-amber-800 bg-amber-50 rounded-xl p-3">
          Este roteiro continua compartilhado com o período em que você estava. Desligue e ligue de novo para compartilhar com o período atual.
        </p>
      )}

      <details className="bg-white rounded-2xl border p-4">
        <summary className="text-[10px] font-black uppercase tracking-widest text-gray-500 cursor-pointer">
          {areaCfg.icon} {areaCfg.label} · Período e UC: {disciplineLabel(disciplines, roteiro.disciplineId) || (roteiro.periodId ? 'UC não informada' : 'não informados')}
        </summary>
        <div className="mt-3">
          <RoteiroClassPicker
            value={{ periodId: roteiro.periodId ?? '', disciplineId: roteiro.disciplineId ?? '' }}
            onChange={(klass) => updateRoteiro(klass)}
          />
          <p className="text-[11px] text-gray-400 mt-2">Opcional. Organiza seus roteiros, a aba da turma, os modelos e o banco público. Fotos já no banco público mantêm a UC de quando foram compartilhadas.</p>
        </div>
      </details>

      <details className="bg-white rounded-2xl border p-4">
        <summary className="text-[10px] font-black uppercase tracking-widest text-gray-500 cursor-pointer">Tipos padrão das 3 dicas: {roteiro.hintTypes.filter(Boolean).join(' · ')}</summary>
        <div className="mt-3">
          <HintTypesPicker value={roteiro.hintTypes} onChange={(hintTypes) => updateRoteiro({ hintTypes })} area={area} />
          <p className="text-[11px] text-gray-400 mt-2">Vale para os itens novos. Cada item pode trocar os tipos dele.</p>
        </div>
      </details>

      {/* Seções */}
      <div className="flex flex-wrap items-center gap-2">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveId(s.id)}
            className={`px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-wide ${s.id === activeId ? 'bg-[#003366] text-white shadow' : 'bg-white border text-[#003366]'}`}
          >
            {s.title || 'Sem nome'} <span className="opacity-60">({s.items.length})</span>
          </button>
        ))}
        <div className="flex items-center gap-1">
          <input
            value={newSectionTitle}
            onChange={(e) => setNewSectionTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAddSection(); }}
            placeholder={sections.length === 0 ? 'Primeira seção (ex.: Pelve)' : 'Nova seção'}
            maxLength={40}
            className="w-44 p-2.5 rounded-xl border border-dashed border-gray-300 text-xs font-bold outline-none focus:border-[#D4A017]"
          />
          <button onClick={handleAddSection} disabled={!newSectionTitle.trim()} className="p-2.5 rounded-xl bg-[#D4A017] text-[#003366] disabled:opacity-40" title="Adicionar seção"><Plus size={16} /></button>
        </div>
      </div>
      {sections.length === 0 && (
        <p className="text-sm text-gray-500 font-medium">
          Divida o roteiro em seções para organizar o estudo (ex.: Pelve, Coxa, Perna e pé). Se preferir não dividir, crie uma seção só.
        </p>
      )}

      {active && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <input
              value={active.title}
              onChange={(e) => renameSection(active, e.target.value)}
              maxLength={40}
              className="flex-1 p-3 rounded-xl bg-white border font-black text-[#003366] outline-none focus:border-[#D4A017]"
            />
            <button onClick={() => handleDeleteSection(active)} className="flex items-center gap-1 px-3 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50">
              <Trash2 size={14} /> Apagar seção
            </button>
          </div>
          {(() => {
            const pendingHints = itemsNeedingHints(active).length;
            return (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => handleGenerateHints(active)}
                  disabled={hinting || pendingHints === 0}
                  title={pendingHints === 0 ? 'Todos os itens com nome já têm dicas' : 'Só itens sem nenhuma dica; o que você escreveu não é tocado'}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4A017] text-[#003366] text-[10px] font-black uppercase tracking-widest hover:bg-[#003366] hover:text-white disabled:opacity-40"
                >
                  {hinting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {hinting ? 'Gerando dicas…' : `Gerar dicas com IA (${Math.min(pendingHints, MAX_HINT_ITEMS_PER_CALL)})`}
                </button>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  {isAdmin ? 'IA sem limite (admin)' : aiUsage === null ? '' : `IA este mês: ${aiUsage} de ${AI_MONTHLY_LIMIT}`}
                </span>
                {hintMessage && <span className="text-xs font-bold text-[#003366]">{hintMessage}</span>}
              </div>
            );
          })()}
          {activeBytes > SECTION_SAFE_BYTES && (
            <p className="text-xs font-bold text-amber-800 bg-amber-50 rounded-xl p-3 flex items-center gap-2">
              <AlertTriangle size={14} /> Esta seção está ficando grande demais para salvar. Divida em duas seções.
            </p>
          )}

          {active.items.map((item, index) => (
            <div key={item.id} className="bg-white rounded-[1.5rem] border shadow-sm p-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-[#003366] text-white flex items-center justify-center font-black text-xs">{index + 1}</span>
                <div className="flex-1 grid gap-2 sm:grid-cols-2">
                  <input
                    value={item.answer}
                    onChange={(e) => updateItem(active.id, item.id, (i) => ({ ...i, answer: e.target.value }))}
                    onBlur={() => refreshBankAnswer(active, item)}
                    placeholder={`Resposta / estrutura (ex.: ${areaCfg.answerExample})`}
                    maxLength={120}
                    className="p-3 rounded-xl bg-gray-50 border font-bold text-sm text-[#003366] outline-none focus:border-[#D4A017]"
                  />
                  <input
                    value={item.question}
                    onChange={(e) => updateItem(active.id, item.id, (i) => ({ ...i, question: e.target.value }))}
                    list={`roteiro-questions-${area}`}
                    placeholder={`Pergunta (ex.: ${areaCfg.defaultQuestion}) — clique para ver sugestões`}
                    maxLength={200}
                    className="p-3 rounded-xl bg-gray-50 border text-sm text-[#003366] outline-none focus:border-[#D4A017]"
                  />
                </div>
                <div className="flex flex-col">
                  <button
                    onClick={() => updateSection(active.id, (s) => {
                      const items = [...s.items];
                      if (index > 0) [items[index - 1], items[index]] = [items[index], items[index - 1]];
                      return { ...s, items };
                    })}
                    disabled={index === 0}
                    className="p-1 text-gray-300 hover:text-[#003366] disabled:opacity-20"
                    title="Subir"
                  ><ChevronUp size={16} /></button>
                  <button
                    onClick={() => updateSection(active.id, (s) => {
                      const items = [...s.items];
                      if (index < items.length - 1) [items[index + 1], items[index]] = [items[index], items[index + 1]];
                      return { ...s, items };
                    })}
                    disabled={index === active.items.length - 1}
                    className="p-1 text-gray-300 hover:text-[#003366] disabled:opacity-20"
                    title="Descer"
                  ><ChevronDown size={16} /></button>
                </div>
                <button
                  onClick={() => {
                    if (!confirm('Apagar este item?')) return;
                    unpublish(item, item.images.map((ref) => ref.imageId));
                    updateSection(active.id, (s) => ({ ...s, items: s.items.filter((i) => i.id !== item.id) }));
                  }}
                  className="p-2 text-gray-300 hover:text-red-500"
                  title="Apagar item"
                ><Trash2 size={16} /></button>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {item.hints.map((hint, h) => (
                  <div key={h} className="rounded-xl border border-gray-100 bg-gray-50 p-2 space-y-1">
                    <input
                      list={hintTypesListId(area)}
                      value={hint.type}
                      onChange={(e) => updateItem(active.id, item.id, (i) => ({ ...i, hints: i.hints.map((x, k) => (k === h ? { ...x, type: e.target.value } : x)) }))}
                      placeholder={`Tipo da dica ${h + 1}`}
                      maxLength={30}
                      className="w-full p-1.5 rounded-lg bg-white border text-[10px] font-black uppercase tracking-wide text-[#D4A017] outline-none"
                    />
                    <textarea
                      value={hint.text}
                      onChange={(e) => updateItem(active.id, item.id, (i) => ({ ...i, hints: i.hints.map((x, k) => (k === h ? { ...x, text: e.target.value } : x)) }))}
                      placeholder="Texto da dica"
                      rows={2}
                      maxLength={400}
                      className="w-full p-2 rounded-lg bg-white border text-xs text-[#003366] outline-none resize-y"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                {item.images.map((ref, imageIndex) => {
                  const record = images.get(ref.imageId);
                  const inPublicBank = bankEntries.has(publicBankEntryId(ref.imageId, item.id));
                  return (
                    <div key={`${ref.imageId}-${imageIndex}`} className="w-40 rounded-xl border overflow-hidden bg-black">
                      <div className="relative aspect-[4/3]">
                        {record ? (
                          <RoteiroThumb image={record} marks={ref.marks} />
                        ) : (
                          <p className="absolute inset-0 flex items-center justify-center text-[10px] text-white/60 font-bold p-2 text-center">Foto removida do banco</p>
                        )}
                      </div>
                      <div className="flex bg-white">
                        <button
                          onClick={() => setMarking({ itemId: item.id, imageIndex })}
                          disabled={!record}
                          className="flex-1 flex items-center justify-center gap-1 py-2 text-[10px] font-black uppercase tracking-widest text-[#003366] hover:bg-blue-50 disabled:opacity-30"
                        >
                          <PenLine size={12} /> Marcar ({ref.marks.length})
                        </button>
                        {record && !record.fileOwnerId && (
                          <button
                            onClick={() => togglePublicBank(active, item, record)}
                            className={`px-2 ${inPublicBank ? 'text-green-600' : 'text-gray-300 hover:text-[#003366]'}`}
                            title={inPublicBank ? 'No banco público — clique para tirar' : 'Compartilhar no banco público'}
                          ><Globe2 size={14} /></button>
                        )}
                        <button
                          onClick={() => removeItemImage(active, item, imageIndex)}
                          className="px-2 text-gray-300 hover:text-red-500"
                          title="Tirar a foto deste item (continua no banco)"
                        ><X size={14} /></button>
                      </div>
                    </div>
                  );
                })}
                <button
                  onClick={() => setPicker({ itemId: item.id })}
                  className="w-40 aspect-[4/3] rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:border-[#D4A017] hover:text-[#003366]"
                >
                  <ImagePlus size={20} /> Adicionar foto
                </button>
              </div>
            </div>
          ))}

          <button
            onClick={() => updateSection(active.id, (s) => ({ ...s, items: [...s.items, emptyItem(roteiro.hintTypes)] }))}
            className="w-full flex items-center justify-center gap-2 p-4 rounded-[1.5rem] border-2 border-dashed border-gray-200 text-[#003366] font-black uppercase text-xs tracking-widest hover:border-[#D4A017]"
          >
            <Plus size={16} /> Novo item
          </button>
        </div>
      )}

      <HintTypesDatalist area={area} />
      <datalist id={`roteiro-questions-${area}`}>
        {areaCfg.suggestedQuestions.map((q) => <option key={q} value={q} />)}
      </datalist>

      {picker && active && (
        <div className="fixed inset-0 z-50 bg-[#003366]/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto" onClick={() => setPicker(null)}>
          <div className="bg-white rounded-[2rem] p-6 w-full max-w-3xl my-8" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-[#003366] uppercase tracking-tighter">Escolher foto</h3>
              <button onClick={() => setPicker(null)} className="p-2 rounded-full bg-gray-100 text-gray-500"><X size={18} /></button>
            </div>
            <ImageBankPanel
              mode="pick"
              defaultLabel={active.title}
              area={area}
              onPick={(image) => {
                setImages((prev) => new Map(prev).set(image.id, image));
                const itemId = picker.itemId;
                const target = active.items.find((i) => i.id === itemId);
                const imageIndex = target ? target.images.length : 0;
                updateItem(active.id, itemId, (i) => ({ ...i, images: [...i.images, { imageId: image.id, marks: [] }] }));
                setPicker(null);
                setMarking({ itemId, imageIndex });
              }}
            />
          </div>
        </div>
      )}

      {marking && markingItem && markingImageRef && markingImage && active && (
        <MarkEditorForImage
          image={markingImage}
          marks={markingImageRef.marks}
          title={markingItem.answer || 'Marcar a imagem'}
          onClose={() => setMarking(null)}
          onSave={(marks) => {
            const { itemId, imageIndex } = marking;
            updateItem(active.id, itemId, (i) => ({ ...i, images: i.images.map((img, k) => (k === imageIndex ? { ...img, marks } : img)) }));
            setMarking(null);
          }}
        />
      )}
    </div>
  );
};

const RoteiroEditorView: React.FC = () => (
  <VipOnly><RoteiroEditor /></VipOnly>
);

export default RoteiroEditorView;
