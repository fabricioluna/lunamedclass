import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Images, Plus, Loader2, ChevronRight, Trash2, Users, Globe2, BookCopy, FileText } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  createRoteiro, createRoteiroFromModel, deleteRoteiro, listMyRoteiros, listSharedWithPeriod,
} from '../../services/roteirosService';
import { deleteRoteiroModel, listRoteiroModels } from '../../services/roteiroModelsService';
import { DEFAULT_HINT_TYPES, type Roteiro } from '../../utils/roteiro';
import { countModelItems, type RoteiroModel } from '../../utils/roteiroCopy';
import PublicBankPanel from './PublicBankPanel';
import ImportRoteiroPanel from './ImportRoteiroPanel';
import RoteiroClassPicker from './RoteiroClassPicker';
import DisciplineFilter from './DisciplineFilter';
import { useData } from '../../contexts/DataContext';
import { disciplineLabel, groupByDiscipline, matchesDiscipline, type RoteiroClass } from '../../utils/roteiroClass';
import { AREAS, areaOf, DEFAULT_AREA, matchesArea, type RoteiroArea } from '../../utils/roteiroArea';
import { AreaFilter, AreaPicker } from './AreaControls';
import VipOnly from './VipOnly';
import ImageBankPanel from './ImageBankPanel';
import HintTypesPicker from './HintTypesPicker';

// /roteiros — "Meus roteiros" e "Meu banco" de fotos (item 6.26, Fase 2); "Da turma",
// "Banco público" e modelos do admin (Fase 4). A aba vem de ?aba= para o "voltar" do estudo.
type Tab = 'roteiros' | 'turma' | 'banco' | 'publico';
const TABS: Tab[] = ['roteiros', 'turma', 'banco', 'publico'];

const RoteirosHome: React.FC = () => {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('aba') as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'roteiros';
  const setTab = (next: Tab) => setParams(next === 'roteiros' ? {} : { aba: next }, { replace: true });
  const [shared, setShared] = useState<Roteiro[] | null>(null);
  const [models, setModels] = useState<RoteiroModel[]>([]);
  const periodId = userProfile?.periodId ?? '';
  const [roteiros, setRoteiros] = useState<Roteiro[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [title, setTitle] = useState('');
  const [hintTypes, setHintTypes] = useState<string[]>(DEFAULT_HINT_TYPES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { disciplines } = useData();
  // Período já vem o do aluno; a UC ele escolhe (os dois opcionais).
  const [klass, setKlass] = useState<RoteiroClass>({ periodId, disciplineId: '' });
  const [ucFilter, setUcFilter] = useState<string | null>(null);
  const [area, setArea] = useState<RoteiroArea>(DEFAULT_AREA);
  const [areaFilter, setAreaFilter] = useState<RoteiroArea | null>(null);
  const meta = { ...klass, area };
  // Trocar a área troca os tipos padrão das dicas (o aluno ainda pode mudar).
  const chooseArea = (next: RoteiroArea) => {
    setArea(next);
    setHintTypes(AREAS[next].defaultHintTypes);
  };

  useEffect(() => {
    setKlass((prev) => (prev.periodId || !periodId ? prev : { ...prev, periodId }));
  }, [periodId]);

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

  useEffect(() => {
    listRoteiroModels().then(setModels).catch((err) => console.error('Erro ao carregar modelos:', err));
  }, []);

  useEffect(() => {
    if (tab !== 'turma' || !currentUser) return;
    setShared(null);
    listSharedWithPeriod(periodId)
      .then((list) => setShared(list.filter((r) => r.ownerId !== currentUser.uid)))
      .catch((err) => {
        console.error('Erro ao carregar roteiros da turma:', err);
        setShared([]);
        setError('Não foi possível carregar os roteiros da turma.');
      });
  }, [tab, periodId, currentUser]);

  const handleFromModel = async (model: RoteiroModel) => {
    if (!currentUser) return;
    setBusy(true);
    setError('');
    try {
      const roteiro = await createRoteiroFromModel(model, currentUser.uid, klass);
      navigate(`/roteiros/${roteiro.id}`);
    } catch (err) {
      console.error('Erro ao criar roteiro do modelo:', err);
      setError('Não foi possível criar o roteiro a partir do modelo. Confira se o seu VIP está ativo.');
      setBusy(false);
    }
  };

  const handleDeleteModel = async (model: RoteiroModel) => {
    if (!confirm(`Tirar o modelo "${model.title}" da lista? Os roteiros já criados a partir dele continuam.`)) return;
    try {
      await deleteRoteiroModel(model.id);
      setModels((prev) => prev.filter((m) => m.id !== model.id));
    } catch (err) {
      console.error('Erro ao apagar modelo:', err);
      alert('Não foi possível apagar o modelo agora.');
    }
  };

  const handleCreate = async () => {
    if (!currentUser || !title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const roteiro = await createRoteiro(currentUser.uid, title.trim(), hintTypes, meta);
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

  const tabButton = (id: Tab, label: string, icon: React.ReactNode) => (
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
        <h1 className="text-3xl font-black text-[#003366] uppercase tracking-tighter">Meus Roteiros</h1>
        <p className="text-sm text-gray-500 font-medium mt-1">Monte seu roteiro de anatomia ou histologia com fotos das peças e lâminas, marque as estruturas e escreva as dicas.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabButton('roteiros', 'Meus roteiros', <BookOpenCheck size={16} />)}
        {tabButton('turma', 'Da minha turma', <Users size={16} />)}
        {tabButton('banco', 'Meu banco de fotos', <Images size={16} />)}
        {tabButton('publico', 'Banco público', <Globe2 size={16} />)}
      </div>

      {error && <p className="text-xs font-bold text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}

      {tab === 'banco' ? (
        <div className="bg-white p-6 rounded-[2rem] border shadow-sm">
          <ImageBankPanel mode="manage" />
        </div>
      ) : tab === 'publico' ? (
        <div className="bg-white p-6 rounded-[2rem] border shadow-sm space-y-3">
          <p className="text-xs text-gray-500 font-medium">Fotos que alunos VIP compartilharam (sem marcações). Para usar uma, abra um item do seu roteiro → Adicionar foto → Banco público. Para compartilhar as suas, use o ícone 🌐 na foto do item.</p>
          <PublicBankPanel />
        </div>
      ) : tab === 'turma' ? (
        <div className="space-y-4">
          {!periodId ? (
            <p className="text-center py-8 text-gray-400 font-bold text-sm">Escolha o seu período no topo da página para ver os roteiros da sua turma.</p>
          ) : shared === null ? (
            <div className="py-10 flex justify-center"><Loader2 size={24} className="animate-spin text-gray-300" /></div>
          ) : shared.length === 0 ? (
            <p className="text-center py-8 text-gray-400 font-bold text-sm">Nenhum colega VIP do seu período compartilhou roteiros ainda.</p>
          ) : (
            <>
            <AreaFilter items={shared} value={areaFilter} onChange={setAreaFilter} />
            {groupByDiscipline(shared.filter((r) => matchesArea(r, areaFilter)), disciplines).map((group) => (
              <div key={group.id || 'sem-uc'} className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{group.label}</p>
                {group.items.map((roteiro) => (
                  <button key={roteiro.id} onClick={() => navigate(`/roteiros/${roteiro.id}/estudar`)} className="w-full flex items-center gap-3 bg-white p-5 rounded-[1.5rem] border shadow-sm text-left group">
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-[#003366] group-hover:text-[#D4A017] truncate">{AREAS[areaOf(roteiro)].icon} {roteiro.title}</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                        {roteiro.sections.length} {roteiro.sections.length === 1 ? 'seção' : 'seções'} · estudar ou duplicar
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-gray-300" />
                  </button>
                ))}
              </div>
            ))}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {creating && importing ? (
            <div className="bg-white p-6 rounded-[2rem] border shadow-sm space-y-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Tipos das 3 dicas (dá para mudar item a item)</p>
                <HintTypesPicker value={hintTypes} onChange={setHintTypes} area={area} />
              </div>
              <AreaPicker value={area} onChange={chooseArea} />
              <RoteiroClassPicker value={klass} onChange={setKlass} />
              <ImportRoteiroPanel hintTypes={hintTypes} klass={meta} onCancel={() => setImporting(false)} />
            </div>
          ) : creating ? (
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
              <AreaPicker value={area} onChange={chooseArea} />
              <RoteiroClassPicker value={klass} onChange={setKlass} />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Tipos das 3 dicas (dá para mudar item a item)</p>
                <HintTypesPicker value={hintTypes} onChange={setHintTypes} area={area} />
              </div>
              <button onClick={() => setImporting(true)} className="w-full flex items-center gap-2 p-3 rounded-xl bg-gray-50 border text-left hover:border-[#D4A017]">
                <FileText size={16} className="text-[#D4A017] shrink-0" />
                <span className="flex-1 font-bold text-sm text-[#003366]">Importar de PDF ou texto</span>
                <span className="text-[10px] font-bold text-gray-400">lista de estruturas e seções</span>
              </button>
              {models.some((m) => areaOf(m) === area) && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Ou comece de um modelo pronto (só o texto; as fotos são suas)</p>
                  {groupByDiscipline(models.filter((m) => areaOf(m) === area), disciplines).map((group) => (
                    <div key={group.id || 'sem-uc'} className="space-y-1.5">
                    {models.some((m) => m.disciplineId) && <p className="text-[9px] font-black uppercase tracking-widest text-[#D4A017]">{group.label}</p>}
                    {group.items.map((model) => (
                    <div key={model.id} className="flex items-center gap-2">
                      <button onClick={() => handleFromModel(model)} disabled={busy} className="flex-1 flex items-center gap-2 p-3 rounded-xl bg-gray-50 border text-left hover:border-[#D4A017] disabled:opacity-50">
                        <BookCopy size={16} className="text-[#D4A017] shrink-0" />
                        <span className="flex-1 min-w-0 font-bold text-sm text-[#003366] truncate">{AREAS[areaOf(model)].icon} {model.title}</span>
                        <span className="text-[10px] font-bold text-gray-400 shrink-0">{model.sections.length} seç. · {countModelItems(model)} itens</span>
                      </button>
                      {isAdmin && <button onClick={() => handleDeleteModel(model)} title="Tirar modelo da lista" className="p-2 text-gray-300 hover:text-red-500"><Trash2 size={14} /></button>}
                    </div>
                    ))}
                    </div>
                  ))}
                </div>
              )}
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
            <>
            <AreaFilter items={roteiros} value={areaFilter} onChange={setAreaFilter} />
            <DisciplineFilter items={roteiros} value={ucFilter} onChange={setUcFilter} />
            {roteiros.filter((r) => matchesArea(r, areaFilter) && matchesDiscipline(r, ucFilter)).map((roteiro) => (
              <div key={roteiro.id} className="flex items-center gap-3 bg-white p-5 rounded-[1.5rem] border shadow-sm">
                <button onClick={() => navigate(`/roteiros/${roteiro.id}`)} className="flex-1 min-w-0 text-left group">
                  <p className="font-black text-[#003366] group-hover:text-[#D4A017] truncate">{AREAS[areaOf(roteiro)].icon} {roteiro.title}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                    {disciplineLabel(disciplines, roteiro.disciplineId) && <span className="text-[#D4A017]">{disciplineLabel(disciplines, roteiro.disciplineId)} · </span>}
                    {roteiro.sections.length} {roteiro.sections.length === 1 ? 'seção' : 'seções'} · dicas: {roteiro.hintTypes.filter(Boolean).join(', ')}
                  </p>
                </button>
                <button onClick={() => handleDelete(roteiro)} title="Apagar roteiro" className="p-2 text-gray-300 hover:text-red-500"><Trash2 size={16} /></button>
                <ChevronRight size={18} className="text-gray-300" />
              </div>
            ))}
            </>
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
