import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, EyeOff, Layers, Brain, Loader2, Copy, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { duplicateRoteiro, getRoteiro, listSections } from '../../services/roteirosService';
import { getImagesByIds, listMyImages } from '../../services/roteiroImagesService';
import { usedImageIds, type Roteiro, type RoteiroImage as RoteiroImageRecord, type RoteiroSection } from '../../utils/roteiro';
import { LAYER_COLORS, recolorMarks, roteiroToLabSimulation, studyPhotos } from '../../utils/roteiroStudy';
import PhotoWithMarks from '../../components/roteiro/PhotoWithMarks';
import { useRoteiroImageUrl } from './useRoteiroImageUrl';
import VipOnly from './VipOnly';

const LabQuizView = lazy(() => import('../lab/LabQuizView'));

// /roteiros/:roteiroId/estudar — estudar o próprio roteiro (item 6.26, Fase 3).
//   Camadas: cada foto com as marcações de todos os itens que a usam; cada item é uma camada
//   que liga/desliga, com cor própria. Nomes escondidos = autoteste.
//   Flashcards: o player do Lab (repetição espaçada, progresso salvo por roteiro e seção).
//   Roteiro da turma (Fase 4): o colega VIP estuda aqui e pode duplicar para editar.

type Mode = 'camadas' | 'flashcards';
const ALL = 'todas';

const LayersStudy: React.FC<{ section: RoteiroSection; images: Map<string, RoteiroImageRecord> }> = ({ section, images }) => {
  const photos = useMemo(() => studyPhotos(section, images), [section, images]);
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showNames, setShowNames] = useState(true);
  const photo = photos[Math.min(index, photos.length - 1)];
  const { url } = useRoteiroImageUrl(photo?.image.storagePath);

  useEffect(() => { setIndex(0); setHidden(new Set()); }, [section.id]);

  if (!photo) {
    return <p className="text-center py-12 text-gray-400 font-bold text-sm">Nenhum item desta seção tem foto ainda.</p>;
  }

  const visibleMarks = photo.layers.flatMap((layer, i) =>
    hidden.has(layer.itemId) ? [] : recolorMarks(layer.marks, LAYER_COLORS[i % LAYER_COLORS.length])
  );
  const toggle = (itemId: string) => setHidden((prev) => {
    const next = new Set(prev);
    if (next.has(itemId)) next.delete(itemId); else next.add(itemId);
    return next;
  });
  const solo = (itemId: string) => setHidden(new Set(photo.layers.map((l) => l.itemId).filter((id) => id !== itemId)));

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_280px]">
      <div className="space-y-3">
        <div className="relative bg-black rounded-[1.5rem] overflow-hidden h-80 md:h-[520px]">
          {url ? (
            <PhotoWithMarks url={url} width={photo.image.width} height={photo.image.height} marks={visibleMarks} className="absolute inset-0" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="animate-spin text-white/40" /></div>
          )}
        </div>
        {photos.length > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => { setIndex((i) => Math.max(0, i - 1)); setHidden(new Set()); }} disabled={index === 0} className="p-2 rounded-xl bg-white border text-[#003366] disabled:opacity-30"><ChevronLeft size={18} /></button>
            <span className="text-xs font-black text-gray-500 uppercase tracking-widest">Foto {index + 1} de {photos.length}</span>
            <button onClick={() => { setIndex((i) => Math.min(photos.length - 1, i + 1)); setHidden(new Set()); }} disabled={index >= photos.length - 1} className="p-2 rounded-xl bg-white border text-[#003366] disabled:opacity-30"><ChevronRight size={18} /></button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-[1.5rem] border p-4 space-y-3 self-start">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1"><Layers size={12} /> Camadas</p>
          <button onClick={() => setShowNames((v) => !v)} className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#003366]">
            {showNames ? <EyeOff size={12} /> : <Eye size={12} />} {showNames ? 'Esconder nomes' : 'Mostrar nomes'}
          </button>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setHidden(new Set())} className="flex-1 py-2 rounded-lg bg-gray-50 border text-[10px] font-black uppercase tracking-widest text-[#003366]">Ligar todas</button>
          <button onClick={() => setHidden(new Set(photo.layers.map((l) => l.itemId)))} className="flex-1 py-2 rounded-lg bg-gray-50 border text-[10px] font-black uppercase tracking-widest text-[#003366]">Desligar todas</button>
        </div>
        <ul className="space-y-1.5">
          {photo.layers.map((layer, i) => {
            const on = !hidden.has(layer.itemId);
            return (
              <li key={`${layer.itemId}-${i}`} className="flex items-center gap-2">
                <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                  <input type="checkbox" checked={on} onChange={() => toggle(layer.itemId)} className="w-4 h-4 accent-[#003366]" />
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: LAYER_COLORS[i % LAYER_COLORS.length] }} />
                  <span className={`text-sm font-bold truncate ${on ? 'text-[#003366]' : 'text-gray-300'}`}>
                    {showNames ? layer.answer : `Estrutura ${i + 1}`}
                  </span>
                </label>
                <button onClick={() => solo(layer.itemId)} title="Mostrar só esta" className="text-[9px] font-black uppercase tracking-widest text-gray-400 hover:text-[#D4A017]">só</button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

const RoteiroStudy: React.FC = () => {
  const { roteiroId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { currentUser } = useAuth();
  const [data, setData] = useState<{ roteiro: Roteiro; sections: RoteiroSection[]; images: Map<string, RoteiroImageRecord> } | null>(null);
  const [error, setError] = useState('');
  const [duplicating, setDuplicating] = useState(false);

  const mode: Mode = params.get('modo') === 'flashcards' ? 'flashcards' : 'camadas';
  const sectionParam = params.get('secao');

  useEffect(() => {
    if (!roteiroId || !currentUser) return;
    (async () => {
      try {
        const roteiro = await getRoteiro(roteiroId);
        if (!roteiro) { setError('Roteiro não encontrado.'); return; }
        const sections = await listSections(roteiro);
        const images = roteiro.ownerId === currentUser.uid
          ? await listMyImages(currentUser.uid)
          : await getImagesByIds([...usedImageIds(sections)]);
        setData({ roteiro, sections, images: new Map(images.map((i) => [i.id, i])) });
      } catch (err) {
        console.error('Erro ao abrir o roteiro para estudo:', err);
        setError('Não foi possível abrir o roteiro.');
      }
    })();
  }, [roteiroId, currentUser]);

  const deck = useMemo(() => {
    if (!data || mode !== 'flashcards') return null;
    const sectionId = sectionParam && sectionParam !== ALL ? sectionParam : null;
    return roteiroToLabSimulation(data.roteiro, data.sections, data.images, sectionId);
  }, [data, mode, sectionParam]);

  if (error) return <p className="max-w-3xl mx-auto my-12 text-center font-bold text-red-700">{error}</p>;
  if (!data) return <div className="py-20 flex justify-center"><Loader2 size={28} className="animate-spin text-gray-300" /></div>;

  const { roteiro, sections, images } = data;
  const isOwner = roteiro.ownerId === currentUser?.uid;

  const handleDuplicate = async () => {
    if (!currentUser) return;
    if (!confirm(`Fazer uma cópia de "${roteiro.title}" para você editar? As fotos não ocupam espaço extra no seu banco.`)) return;
    setDuplicating(true);
    try {
      const copy = await duplicateRoteiro(roteiro, currentUser.uid);
      navigate(`/roteiros/${copy.id}`);
    } catch (err) {
      console.error('Erro ao duplicar roteiro:', err);
      alert('Não foi possível duplicar o roteiro agora. Confira se o seu VIP está ativo.');
      setDuplicating(false);
    }
  };
  const set = (patch: Record<string, string>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    Object.entries(patch).forEach(([k, v]) => next.set(k, v));
    return next;
  }, { replace: true });

  // Camadas são por seção; flashcards aceitam o roteiro inteiro.
  const layerSection = sections.find((s) => s.id === sectionParam) ?? sections[0];
  const flashSection = sectionParam ?? ALL;

  if (mode === 'flashcards' && deck && deck.simulation.questions.length > 0) {
    return (
      <Suspense fallback={<div className="py-20 flex justify-center"><Loader2 size={28} className="animate-spin text-gray-300" /></div>}>
        <LabQuizView
          key={deck.simulation.id}
          simulation={deck.simulation}
          userId={currentUser?.uid}
          onBack={() => set({ modo: 'camadas' })}
        />
      </Suspense>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(isOwner ? `/roteiros/${roteiro.id}` : '/roteiros?aba=turma')}
          className="p-2 rounded-xl bg-white border text-[#003366]"
          title={isOwner ? 'Voltar à edição' : 'Roteiros da turma'}
        ><ArrowLeft size={18} /></button>
        <h1 className="flex-1 min-w-0 text-2xl font-black text-[#003366] uppercase tracking-tighter truncate">{roteiro.title}</h1>
      </div>
      {!isOwner && (
        <div className="flex flex-wrap items-center gap-3 bg-blue-50 rounded-xl p-3">
          <p className="flex-1 min-w-[200px] text-xs font-bold text-[#003366] flex items-center gap-2"><Users size={14} /> Roteiro compartilhado por um colega da turma. Para editar, faça uma cópia.</p>
          <button onClick={handleDuplicate} disabled={duplicating} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] hover:text-[#003366] disabled:opacity-50">
            {duplicating ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />} Duplicar para mim
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={() => set({ modo: 'camadas' })} className={`flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest ${mode === 'camadas' ? 'bg-[#003366] text-white shadow-lg' : 'bg-white text-gray-400 border'}`}>
          <Layers size={16} /> Estudar por camadas
        </button>
        <button onClick={() => set({ modo: 'flashcards', secao: flashSection })} className={`flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest ${mode === 'flashcards' ? 'bg-[#003366] text-white shadow-lg' : 'bg-white text-gray-400 border'}`}>
          <Brain size={16} /> Flashcards
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {mode === 'flashcards' && (
          <button onClick={() => set({ secao: ALL })} className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase ${flashSection === ALL ? 'bg-[#D4A017] text-[#003366]' : 'bg-white border text-[#003366]'}`}>
            Roteiro inteiro
          </button>
        )}
        {sections.map((s) => {
          const active = mode === 'camadas' ? layerSection?.id === s.id : flashSection === s.id;
          return (
            <button key={s.id} onClick={() => set({ secao: s.id })} className={`px-4 py-2 rounded-xl text-[11px] font-black uppercase ${active ? 'bg-[#D4A017] text-[#003366]' : 'bg-white border text-[#003366]'}`}>
              {s.title || 'Sem nome'}
            </button>
          );
        })}
      </div>

      {sections.length === 0 ? (
        <p className="text-center py-12 text-gray-400 font-bold text-sm">Este roteiro ainda não tem seções. Volte à edição e crie a primeira.</p>
      ) : mode === 'camadas' ? (
        layerSection && <LayersStudy section={layerSection} images={images} />
      ) : (
        <p className="text-center py-12 text-gray-400 font-bold text-sm">
          Nenhum card para estudar aqui: os itens precisam de resposta e de pelo menos uma foto.
        </p>
      )}
      {mode === 'flashcards' && deck && deck.skippedWithoutImage > 0 && deck.simulation.questions.length === 0 && (
        <p className="text-center text-xs text-gray-400">{deck.skippedWithoutImage} item(ns) sem foto ficaram de fora.</p>
      )}
    </div>
  );
};

const RoteiroStudyView: React.FC = () => (
  <VipOnly><RoteiroStudy /></VipOnly>
);

export default RoteiroStudyView;
