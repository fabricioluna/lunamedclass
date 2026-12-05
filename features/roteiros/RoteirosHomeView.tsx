import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck, Images, Plus, Loader2, ChevronRight, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { createRoteiro, deleteRoteiro, listMyRoteiros } from '../../services/roteirosService';
import { DEFAULT_HINT_TYPES, type Roteiro } from '../../utils/roteiro';
import VipOnly from './VipOnly';
import ImageBankPanel from './ImageBankPanel';
import HintTypesPicker from './HintTypesPicker';

// /roteiros — "Meus roteiros" e "Meu banco" de fotos (item 6.26, Fase 2).
const RoteirosHome: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'roteiros' | 'banco'>('roteiros');
  const [roteiros, setRoteiros] = useState<Roteiro[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [hintTypes, setHintTypes] = useState<string[]>(DEFAULT_HINT_TYPES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    listMyRoteiros(currentUser.uid)
      .then(setRoteiros)
      .catch((err) => {
        console.error('Erro ao carregar roteiros:', err);
        setRoteiros([]);
        setError('Não foi possível carregar seus roteiros. Verifique a conexão.');
      });
  }, [currentUser]);

  const handleCreate = async () => {
    if (!currentUser || !title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const roteiro = await createRoteiro(currentUser.uid, title.trim(), hintTypes);
      navigate(`/roteiros/${roteiro.id}`);
    } catch (err) {
      console.error('Erro ao criar roteiro:', err);
      setError('Não foi possível criar o roteiro. Confira se o seu VIP está ativo.');
      setBusy(false);
    }
  };

  const handleDelete = async (roteiro: Roteiro) => {
    if (!confirm(`Apagar o roteiro "${roteiro.title}"? As fotos continuam no seu banco.`)) return;
    try {
      await deleteRoteiro(roteiro);
      setRoteiros((prev) => (prev ?? []).filter((r) => r.id !== roteiro.id));
    } catch (err) {
      console.error('Erro ao apagar roteiro:', err);
      alert('Não foi possível apagar o roteiro agora.');
    }
  };

  const tabButton = (id: typeof tab, label: string, icon: React.ReactNode) => (
    <button
      onClick={() => setTab(id)}
      className={`flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest ${tab === id ? 'bg-[#003366] text-white shadow-lg' : 'bg-white text-gray-400 border border-gray-100'}`}
    >
      {icon} {label}
    </button>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-black text-[#003366] uppercase tracking-tighter">Meus Roteiros de Anatomia</h1>
        <p className="text-sm text-gray-500 font-medium mt-1">Monte seu roteiro com fotos das peças, marque as estruturas e escreva as dicas.</p>
      </div>

      <div className="flex gap-2">
        {tabButton('roteiros', 'Meus roteiros', <BookOpenCheck size={16} />)}
        {tabButton('banco', 'Meu banco de fotos', <Images size={16} />)}
      </div>

      {error && <p className="text-xs font-bold text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}

      {tab === 'banco' ? (
        <div className="bg-white p-6 rounded-[2rem] border shadow-sm">
          <ImageBankPanel mode="manage" />
        </div>
      ) : (
        <div className="space-y-4">
          {creating ? (
            <div className="bg-white p-6 rounded-[2rem] border shadow-sm space-y-4">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
                placeholder="Nome do roteiro (ex.: Membro inferior — ossos)"
                maxLength={80}
                autoFocus
                className="w-full p-4 bg-gray-50 rounded-xl border-2 border-gray-200 focus:border-[#D4A017] outline-none font-bold text-[#003366]"
              />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Tipos das 3 dicas (dá para mudar item a item)</p>
                <HintTypesPicker value={hintTypes} onChange={setHintTypes} />
              </div>
              <div className="flex gap-2">
                <button onClick={handleCreate} disabled={!title.trim() || busy} className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#003366] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[#D4A017] disabled:opacity-50">
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Criar roteiro
                </button>
                <button onClick={() => setCreating(false)} className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Cancelar</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setCreating(true)} className="w-full flex items-center justify-center gap-2 p-5 rounded-[2rem] border-2 border-dashed border-gray-200 text-[#003366] font-black uppercase text-xs tracking-widest hover:border-[#D4A017]">
              <Plus size={18} /> Novo roteiro
            </button>
          )}

          {roteiros === null ? (
            <div className="py-10 flex justify-center"><Loader2 size={24} className="animate-spin text-gray-300" /></div>
          ) : roteiros.length === 0 ? (
            <p className="text-center py-8 text-gray-400 font-bold text-sm">Você ainda não tem roteiros.</p>
          ) : (
            roteiros.map((roteiro) => (
              <div key={roteiro.id} className="flex items-center gap-3 bg-white p-5 rounded-[1.5rem] border shadow-sm">
                <button onClick={() => navigate(`/roteiros/${roteiro.id}`)} className="flex-1 min-w-0 text-left group">
                  <p className="font-black text-[#003366] group-hover:text-[#D4A017] truncate">{roteiro.title}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                    {roteiro.sections.length} {roteiro.sections.length === 1 ? 'seção' : 'seções'} · dicas: {roteiro.hintTypes.filter(Boolean).join(', ')}
                  </p>
                </button>
                <button onClick={() => handleDelete(roteiro)} title="Apagar roteiro" className="p-2 text-gray-300 hover:text-red-500"><Trash2 size={16} /></button>
                <ChevronRight size={18} className="text-gray-300" />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

const RoteirosHomeView: React.FC = () => (
  <VipOnly><RoteirosHome /></VipOnly>
);

export default RoteirosHomeView;
