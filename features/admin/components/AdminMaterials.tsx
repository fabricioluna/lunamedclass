import React, { useState, useEffect, useMemo } from 'react';
import { SimulationInfo, Summary, FirebaseTimestamp, AcademicUnit } from '../../../types';
import { Trash2, Loader2, BadgeCheck } from 'lucide-react';
import {
  subscribeToAllMaterials, addMaterialFile, addMaterialLink, deleteMaterial, clearMaterials,
} from '../../../services/materialsService';
import { PERIODS } from '../../../data/periods';
import { formatFileSize } from '../../../utils/formatters';

interface AdminMaterialsProps {
  disciplines: SimulationInfo[];
}

// === HELPER DE TIPAGEM ESTRITA ===
// Garante extração segura do tempo para ordenação, sem estourar erros no TypeScript
const getSeconds = (ts?: FirebaseTimestamp): number => {
  if (!ts) return 0;
  if (typeof ts === 'object' && 'seconds' in ts) return ts.seconds;
  if (typeof ts === 'number') return Math.floor(ts / 1000);
  if (typeof ts === 'string') return Math.floor(new Date(ts).getTime() / 1000);
  return 0;
};

const AdminMaterials: React.FC<AdminMaterialsProps> = ({ disciplines }) => {
  // ESTADOS LOCAIS
  const [matPeriod, setMatPeriod] = useState(''); 
  const [matDisc, setMatDisc] = useState('');
  
  // === NOVO: ESTADO DA UNIDADE ===
  const [matUnit, setMatUnit] = useState<AcademicUnit>('N1');
  const [matTheme, setMatTheme] = useState('');

  const [matType, setMatType] = useState<'summary' | 'script' | 'other'>('summary');
  const [matTitle, setMatTitle] = useState('');
  const [matAuthor, setMatAuthor] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matUploadMode, setMatUploadMode] = useState<'file' | 'link'>('link');
  const [matFile, setMatFile] = useState<File | null>(null);
  const [matIsVerified, setMatIsVerified] = useState(true);
  const [isMatUploading, setIsMatUploading] = useState(false);
  
  // FILTROS DA LISTA
  const [discFilterMat, setDiscFilterMat] = useState('');
  const [unitFilterMat, setUnitFilterMat] = useState<AcademicUnit | ''>(''); // NOVO: Filtro de Unidade na lista
  const [themeFilterMat, setThemeFilterMat] = useState('');
  const [liveMaterials, setLiveMaterials] = useState<Summary[]>([]);

  // BUSCAR MATERIAIS EM TEMPO REAL
  useEffect(() => {
    const unsubscribe = subscribeToAllMaterials((docs) => {
      const sortedDocs = [...docs].sort((a, b) => {
        const timeA = getSeconds(a.createdAt);
        const timeB = getSeconds(b.createdAt);
        return timeB - timeA;
      });
      setLiveMaterials(sortedDocs);
    });
    return () => unsubscribe();
  }, []);

  // Verifica se a disciplina selecionada é UC (pois UC não usa N1/N2 obrigatoriamente)
  const selectedDisciplineObj = disciplines.find(d => d.id === matDisc);
  const isUC = selectedDisciplineObj?.category === 'UC';

  // FUNÇÕES DE AÇÃO
  const handlePublishAdminMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matDisc || !matTitle) return alert("Preencha a disciplina e o título.");

    const finalAuthor = matAuthor.trim() !== '' 
      ? matAuthor 
      : (matIsVerified ? "Monitoria / Equipe Luna" : "Administração");

    try {
      setIsMatUploading(true);

      // Se for UC, salva sempre como N1 para compatibilidade, senão pega do state
      const targetUnit = isUC ? 'N1' : matUnit;

      const meta = {
        title: matTitle,
        author: finalAuthor,
        description: "Adicionado via Painel Admin",
        type: matType,
        disciplineId: matDisc,
        unit: targetUnit as AcademicUnit, // <-- INJETADO
        isVerified: matIsVerified,
        ...(matTheme ? { theme: matTheme } : {}), // Opcional: Firestore rejeita campo com valor undefined
      };

      if (matUploadMode === 'file') {
        if (!matFile) {
          setIsMatUploading(false);
          return alert("Selecione um arquivo para enviar.");
        }

        await addMaterialFile(meta, matFile, formatFileSize);

      } else {
        if (!matUrl) {
          setIsMatUploading(false);
          return alert("Insira o link de compartilhamento.");
        }

        await addMaterialLink(meta, matUrl);
      }

      setMatTitle('');
      setMatAuthor('');
      setMatUrl('');
      setMatFile(null);
      setMatTheme('');
      alert(`Material ${matIsVerified ? 'Oficial ' : ''}publicado com sucesso${!isUC ? ` na unidade ${targetUnit}` : ''}!`);
      const fileInput = document.getElementById('adminFileInput') as HTMLInputElement;
      if(fileInput) fileInput.value = '';

    } catch (error) {
      console.error(error);
      alert('Erro ao publicar material. Verifique a conexão com o Firebase.');
    } finally {
      setIsMatUploading(false);
    }
  };

  const handleDeleteLiveMaterial = async (mat: Summary) => {
    if (!confirm(`Excluir permanentemente o material "${mat.title || mat.label}"?`)) return;

    try {
      await deleteMaterial(mat);
    } catch (error) {
      console.error("Erro ao deletar:", error);
      alert("Erro ao excluir o material.");
    }
  };

  const handleClearLiveMaterials = async () => {
    if (!confirm(`⚠️ AÇÃO DESTRUTIVA: Apagar os materiais ${discFilterMat ? 'da disciplina selecionada' : 'de TODAS as disciplinas'} e DESTRUIR OS ARQUIVOS PDFs DO SERVIDOR?`)) return;

    try {
      const matsToDelete = liveMaterials.filter(m => {
        const matchDisc = !discFilterMat || m.disciplineId === discFilterMat;
        const matchUnit = !unitFilterMat || (m.unit || 'N1') === unitFilterMat;
        return matchDisc && matchUnit;
      });
      await clearMaterials(matsToDelete);
      alert("✅ Materiais e arquivos selecionados foram apagados com sucesso.");
    } catch (error) {
      alert("Erro ao limpar materiais.");
    }
  };

  // Memoização do filtro da lista de materiais
  const filteredMaterialsList = useMemo(() => {
    return liveMaterials.filter(s => {
      const matchDisc = !discFilterMat || s.disciplineId === discFilterMat;
      const matchUnit = !unitFilterMat || (s.unit || 'N1') === unitFilterMat;
      const matchTheme = !themeFilterMat || s.theme === themeFilterMat;
      return matchDisc && matchUnit && matchTheme;
    });
  }, [liveMaterials, discFilterMat, unitFilterMat, themeFilterMat]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in zoom-in duration-500">
      <div className="lg:col-span-4 bg-white p-8 rounded-[2.5rem] border shadow-sm h-fit">
        <h3 className="text-xl font-black text-[#003366] mb-6 uppercase tracking-tighter">Publicar Material Oficial</h3>
        <form onSubmit={handlePublishAdminMaterial} className="space-y-4">
          
          <select value={matPeriod} onChange={e => { setMatPeriod(e.target.value); setMatDisc(''); }} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" required disabled={isMatUploading}>
            <option value="">Período...</option>
            {PERIODS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>

          <select value={matDisc} onChange={e => { setMatDisc(e.target.value); setMatTheme(''); }} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" required disabled={isMatUploading || !matPeriod}>
            <option value="">Disciplina...</option>
            {disciplines
              .filter(d => !matPeriod || d.periodId === matPeriod)
              .map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>

          {/* SELETOR DE TEMA (mesma lista cadastrada em "Temas/Eixos" pra essa disciplina; opcional) */}
          {matDisc && (selectedDisciplineObj?.themes?.length ?? 0) > 0 && (
            <select value={matTheme} onChange={e => setMatTheme(e.target.value)} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" disabled={isMatUploading}>
              <option value="">Tema (opcional)...</option>
              {selectedDisciplineObj?.themes?.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          )}

          {/* SELETOR DE UNIDADE (Oculto se for UC, pois não precisa dividir) */}
          {!isUC && matDisc && (
            <select value={matUnit} onChange={e => setMatUnit(e.target.value as AcademicUnit)} className="w-full p-4 bg-blue-50 text-blue-900 rounded-xl font-black text-sm outline-none border-2 border-blue-200 focus:border-[#003366]" required disabled={isMatUploading}>
              <option value="N1">Unidade N1 (1º Ciclo)</option>
              <option value="N2">Unidade N2 (2º Ciclo)</option>
            </select>
          )}
          
          <select value={matType} onChange={e => setMatType(e.target.value as 'summary' | 'script' | 'other')} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" required disabled={isMatUploading}>
            <option value="summary">Resumo Teórico</option>
            <option value="script">Roteiro de Prática</option>
            <option value="other">Outro / Material Extra</option>
          </select>

          <input type="text" placeholder="Título do Material" value={matTitle} onChange={e => setMatTitle(e.target.value)} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" required disabled={isMatUploading} />
          
          <input type="text" placeholder="Autor (ex: João Silva)" value={matAuthor} onChange={e => setMatAuthor(e.target.value)} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" disabled={isMatUploading} />

          <div className="flex p-1 bg-gray-100 rounded-xl mb-2 shadow-inner">
            <button type="button" onClick={() => setMatUploadMode('link')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${matUploadMode === 'link' ? 'bg-white text-[#003366] shadow-sm' : 'text-gray-500 hover:text-[#003366]'}`} disabled={isMatUploading}>Link (Nuvem)</button>
            <button type="button" onClick={() => setMatUploadMode('file')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${matUploadMode === 'file' ? 'bg-white text-[#003366] shadow-sm' : 'text-gray-500 hover:text-[#003366]'}`} disabled={isMatUploading}>Arquivo Local</button>
          </div>

          {matUploadMode === 'link' ? (
            <input type="url" placeholder="Link Compartilhado (Drive...)" value={matUrl} onChange={e => setMatUrl(e.target.value)} className="w-full p-4 bg-gray-50 rounded-xl font-bold text-sm outline-none border-2 border-transparent focus:border-[#D4A017]" required disabled={isMatUploading} />
          ) : (
            <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-300">
              <label className="block text-[10px] font-black uppercase text-[#003366] mb-2 cursor-pointer">
                Selecionar Arquivo PDF / DOCX
                <input id="adminFileInput" type="file" onChange={e => setMatFile(e.target.files ? e.target.files[0] : null)} className="w-full text-xs text-gray-700 mt-2" required disabled={isMatUploading} />
              </label>
            </div>
          )}

          <label className="flex items-center gap-3 p-4 bg-emerald-50 rounded-xl cursor-pointer border border-emerald-100 transition-all hover:bg-emerald-100 mt-2">
            <input type="checkbox" checked={matIsVerified} onChange={e => setMatIsVerified(e.target.checked)} className="w-5 h-5 accent-emerald-600" disabled={isMatUploading}/>
            <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest flex items-center gap-1">
              Selo de Verificado <BadgeCheck size={14}/>
            </span>
          </label>

          <button type="submit" disabled={isMatUploading} className="w-full bg-[#003366] text-white py-4 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg hover:bg-[#D4A017] transition-all flex justify-center items-center gap-2 mt-4">
            {isMatUploading ? <Loader2 size={16} className="animate-spin"/> : null}
            {isMatUploading ? 'Enviando...' : 'Publicar Material 🚀'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-8 bg-white p-8 rounded-[2.5rem] border shadow-sm">
         <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b pb-4">
            <div className="flex flex-col gap-2">
              <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Gestão de Materiais em Nuvem</h3>
              <button
                onClick={handleClearLiveMaterials}
                className="bg-red-100 text-red-600 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-red-200 transition-all w-fit shadow-sm"
              >
                Apagar {discFilterMat ? 'da Seleção' : 'Tudo'} (INCLUI ARQUIVOS) 🗑️
              </button>
            </div>
            <div className="flex flex-wrap gap-2 max-w-full">
                <select value={discFilterMat} onChange={e => { setDiscFilterMat(e.target.value); setUnitFilterMat(''); setThemeFilterMat(''); }} className="max-w-full p-3 bg-gray-50 rounded-xl text-[10px] font-black uppercase outline-none border-2 border-transparent focus:border-[#003366]">
                  <option value="">Todas Disciplinas</option>
                  {disciplines.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>

                {/* NOVO: SELETOR DE UNIDADE NO FILTRO DA LISTAGEM */}
                {discFilterMat && disciplines.find(d => d.id === discFilterMat)?.category !== 'UC' && (
                  <select value={unitFilterMat} onChange={e => setUnitFilterMat(e.target.value as AcademicUnit | '')} className="p-3 bg-blue-50 text-blue-900 rounded-xl text-[10px] font-black uppercase outline-none border-2 border-transparent focus:border-[#003366]">
                    <option value="">Ambas Unidades</option>
                    <option value="N1">Unidade N1</option>
                    <option value="N2">Unidade N2</option>
                  </select>
                )}

                {/* FILTRO POR TEMA (só quando a disciplina selecionada tem temas cadastrados) */}
                {discFilterMat && (disciplines.find(d => d.id === discFilterMat)?.themes?.length ?? 0) > 0 && (
                  <select value={themeFilterMat} onChange={e => setThemeFilterMat(e.target.value)} className="max-w-full p-3 bg-gray-50 rounded-xl text-[10px] font-black uppercase outline-none border-2 border-transparent focus:border-[#003366]">
                    <option value="">Todos os Temas</option>
                    {disciplines.find(d => d.id === discFilterMat)?.themes?.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                )}
            </div>
         </div>
         
         <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
            {filteredMaterialsList.map(s => (
              <div key={s.id} className="p-4 bg-gray-50 rounded-2xl border flex justify-between items-center group hover:border-red-100 transition-all">
                <div className="flex items-center gap-4">
                   <span className="text-2xl">{s.label === 'LINK' ? '🔗' : '📄'}</span>
                   <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#003366]">{s.title || s.label}</p>
                        {s.isVerified && <span title="Material Verificado"><BadgeCheck size={14} className="text-emerald-500" /></span>}
                      </div>
                      <p className="text-[9px] font-black uppercase text-gray-400 mt-1">
                        {s.disciplineId} • {s.unit ? `[${s.unit}]` : '[N1]'} • {s.type === 'summary' ? 'Resumo' : s.type === 'script' ? 'Roteiro' : 'Outro'} • {s.date} {s.author ? `• por ${s.author}` : ''} {s.theme ? `• ${s.theme}` : ''}
                      </p>
                   </div>
                </div>
                <button onClick={() => handleDeleteLiveMaterial(s)} className="text-red-300 hover:text-red-500 transition-colors p-2">
                  <Trash2 size={20}/>
                </button>
              </div>
            ))}
            {filteredMaterialsList.length === 0 && (
              <p className="text-center py-10 text-gray-300 italic font-bold">Nenhum material encontrado.</p>
            )}
         </div>
      </div>
    </div>
  );
};

export default AdminMaterials;