import React, { useState, useEffect } from 'react';
import { SimulationInfo, AcademicUnit } from '../types';
import { Clock, Lock, FolderOpen, PenTool, Milestone, Layers, Stethoscope } from 'lucide-react';
import { fetchOsceStationsOnce } from '../services/osceService';
import { isFeatureLocked } from '../utils/featureLocks';

interface DisciplineViewProps {
  disciplineId: string;
  disciplines: SimulationInfo[];
  onSelectOption: (type: string, unit?: AcademicUnit) => void;
}

const DisciplineView: React.FC<DisciplineViewProps> = ({ disciplineId, disciplines, onSelectOption }) => {
  const [selectedUnit, setSelectedUnit] = useState<AcademicUnit | null>(null);

  // null = ainda não sabemos (carregando ou falha): o botão abre normalmente e a lista resolve.
  const [stationCount, setStationCount] = useState<number | null>(null);

  const discipline = disciplines.find(d => d.id === disciplineId);

  useEffect(() => {
    setSelectedUnit(null);
  }, [disciplineId]);

  const isHabMed = discipline?.category === 'HABMED';

  useEffect(() => {
    setStationCount(null);
    if (!isHabMed || !selectedUnit) return;
    let cancelled = false;
    fetchOsceStationsOnce()
      .then((stations) => {
        if (cancelled) return;
        setStationCount(stations.filter((s) =>
          s.mode === 'clinical' && s.disciplineId === disciplineId && (s.unit || 'N1') === selectedUnit).length);
      })
      .catch((error) => console.error('Erro ao contar estações OSCE:', error));
    return () => { cancelled = true; };
  }, [isHabMed, disciplineId, selectedUnit]);

  if (!discipline) return null;

  // UC não tem unidade; HabMed, IESC e UCCG pedem N1 ou N2 antes de abrir.
  const isModular = discipline.category !== 'UC';

  // Travas da aba "Acessos" do admin, avaliadas contra a unidade escolhida (item 6.8).
  const locked = discipline.lockedFeatures || [];
  const isLockedHere = (featureId: string) => isFeatureLocked(locked, featureId, selectedUnit);
  const isQuizLocked = isLockedHere('quiz');
  const isMaterialsLocked = isLockedHere('materials');
  const isOsceLocked = isLockedHere('lab_osce');
  const isOsceEmpty = stationCount === 0;

  const handleAction = (featureId: string, action: string) => {
    if (isLockedHere(featureId)) {
      alert(selectedUnit
        ? `Esta funcionalidade está bloqueada na unidade ${selectedUnit} pela administração.`
        : "Esta funcionalidade está temporariamente bloqueada pela administração.");
      return;
    }
    onSelectOption(action, selectedUnit || undefined);
  };

  if (isModular && !selectedUnit) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 animate-in fade-in slide-in-from-bottom-8 duration-700 pb-32">
        <div className="text-center mb-12 animate-in zoom-in-95 duration-500 mt-8">
          <div className="w-24 h-24 mx-auto bg-white rounded-full flex items-center justify-center text-5xl shadow-xl border-4 border-[#003366] mb-6">
            {discipline.icon}
          </div>
          <h2 className="text-3xl md:text-4xl font-black text-[#003366] tracking-tighter mb-4">
            Selecione a Unidade
          </h2>
          <p className="text-gray-500 font-medium max-w-lg mx-auto">
            A disciplina <strong className="text-[#003366]">{discipline.title}</strong> é modular. Escolha qual unidade acadêmica você deseja acessar para carregar os conteúdos específicos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          <button 
            onClick={() => setSelectedUnit('N1')}
            className="bg-white p-8 rounded-[2rem] border-2 border-transparent hover:border-[#D4A017] hover:shadow-2xl transition-all group relative overflow-hidden flex flex-col items-center text-center animate-in slide-in-from-bottom-4 duration-500"
          >
            <div className="w-16 h-16 bg-blue-50 text-[#003366] rounded-2xl flex items-center justify-center mb-6 group-hover:bg-[#003366] group-hover:text-white transition-colors">
               <Milestone size={32} />
            </div>
            <h3 className="text-2xl font-black text-[#003366] mb-2 uppercase tracking-tight">Unidade N1</h3>
            <p className="text-sm text-gray-500 font-medium">Avaliações teóricas, checklists e materiais referentes ao 1º Bimestre.</p>
          </button>

          <button 
            onClick={() => setSelectedUnit('N2')}
            className="bg-white p-8 rounded-[2rem] border-2 border-transparent hover:border-[#D4A017] hover:shadow-2xl transition-all group relative overflow-hidden flex flex-col items-center text-center animate-in slide-in-from-bottom-4 duration-700"
          >
            <div className="w-16 h-16 bg-blue-50 text-[#003366] rounded-2xl flex items-center justify-center mb-6 group-hover:bg-[#003366] group-hover:text-white transition-colors">
               <Layers size={32} />
            </div>
            <h3 className="text-2xl font-black text-[#003366] mb-2 uppercase tracking-tight">Unidade N2</h3>
            <p className="text-sm text-gray-500 font-medium">Avaliações teóricas, checklists e materiais referentes ao 2º Bimestre.</p>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 animate-in fade-in slide-in-from-bottom-8 duration-700 pb-32 mt-8">

      <div className="bg-white rounded-[3rem] p-8 md:p-14 shadow-2xl border border-gray-100 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#f4f7f6] rounded-full -mr-20 -mt-20 opacity-50"></div>
        <div className="flex flex-col md:flex-row gap-8 items-center md:items-start relative z-10">
          
          <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center text-6xl shadow-xl border-4 border-[#003366] shrink-0">
            {discipline.icon}
          </div>

          <div className="text-center md:text-left">
            <span className="bg-green-100 text-green-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-4 inline-block shadow-sm mr-2">
              Módulo Ativo
            </span>
            {selectedUnit && (
              <span className="bg-blue-100 text-[#003366] px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-4 inline-block shadow-sm">
                Unidade {selectedUnit}
              </span>
            )}
            <h1 className="text-4xl md:text-5xl font-black text-[#003366] mb-4 tracking-tighter leading-tight">
              {discipline.title}
            </h1>
            <p className="text-gray-600 text-lg leading-relaxed max-w-2xl font-medium">
              {discipline.description}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        
        {/* SIMULADO TEÓRICO */}
        <button 
          onClick={() => handleAction('quiz', 'quiz-setup')} 
          className={`p-6 md:p-8 rounded-[2rem] text-left transition-all group border-2 relative overflow-hidden ${
            isQuizLocked 
              ? 'bg-gray-50 border-gray-200 opacity-70 grayscale cursor-not-allowed' 
              : 'bg-white border-transparent hover:border-[#D4A017] hover:shadow-xl'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl transition-colors ${
              isQuizLocked ? 'bg-gray-200 text-gray-400' : 'bg-blue-50 text-[#003366] group-hover:bg-[#003366] group-hover:text-white'
            }`}>
              <div className="flex items-center justify-center">
                <PenTool size={24} />
              </div>
            </div>
            <div className={`transition-colors ${isQuizLocked ? 'text-gray-300' : 'text-gray-300 group-hover:text-[#D4A017]'}`}>→</div>
          </div>
          <h3 className={`text-xl font-black mb-2 uppercase tracking-tight ${isQuizLocked ? 'text-gray-400' : 'text-[#003366]'}`}>Simulado Teórico</h3>
          <p className={`text-xs font-medium ${isQuizLocked ? 'text-gray-400' : 'text-gray-500'}`}>Avalie seus conhecimentos com questões de múltipla escolha.</p>
          {isLockedHere('quiz') && (
            <div className="absolute top-6 right-6 bg-red-500/90 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 z-10">
              <Lock size={12}/> Bloqueado
            </div>
          )}
        </button>

        {/* SIMULADO OSCE — só nas Habilidades Médicas */}
        {isHabMed && (
          <button
            onClick={() => handleAction('lab_osce', 'osce')}
            disabled={isOsceEmpty}
            className={`p-6 md:p-8 rounded-[2rem] text-left transition-all group border-2 relative overflow-hidden ${
              isOsceLocked || isOsceEmpty
                ? 'bg-gray-50 border-gray-200 opacity-70 grayscale cursor-not-allowed'
                : 'bg-gradient-to-br from-[#003366] to-[#001f3f] border-transparent hover:scale-[1.02] shadow-xl'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                isOsceLocked || isOsceEmpty ? 'bg-gray-200 text-gray-400' : 'bg-white/10 text-white group-hover:bg-[#D4A017] group-hover:text-[#003366]'
              }`}>
                <Stethoscope size={24} />
              </div>
              {!isOsceLocked && !isOsceEmpty && <div className="text-white/60 group-hover:text-[#D4A017]">→</div>}
            </div>
            <h3 className={`text-xl font-black mb-2 uppercase tracking-tight ${isOsceLocked || isOsceEmpty ? 'text-gray-400' : 'text-[#D4A017]'}`}>Simulado OSCE</h3>
            <p className={`text-xs font-medium ${isOsceLocked || isOsceEmpty ? 'text-gray-400' : 'text-blue-100'}`}>
              Escolha as ações certas entre as opções e coloque em ordem.
            </p>
            {isOsceLocked ? (
              <div className="absolute top-6 right-6 bg-red-500/90 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 z-10">
                <Lock size={12}/> Bloqueado
              </div>
            ) : isOsceEmpty && (
              <div className="absolute top-6 right-6 bg-gray-500 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 z-10">
                <Clock size={12}/> Em breve
              </div>
            )}
          </button>
        )}

        {/* CENTRAL DE MATERIAIS */}
        <button 
          onClick={() => handleAction('materials', 'summaries-list')} 
          className={`p-6 md:p-8 rounded-[2rem] text-left transition-all group border-2 relative overflow-hidden ${
            isMaterialsLocked 
              ? 'bg-gray-50 border-gray-200 opacity-70 grayscale cursor-not-allowed' 
              : 'bg-white border-transparent hover:border-[#D4A017] hover:shadow-xl'
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl transition-colors ${
              isMaterialsLocked ? 'bg-gray-200 text-gray-400' : 'bg-blue-50 text-[#003366] group-hover:bg-[#003366] group-hover:text-white'
            }`}>
              <FolderOpen size={24} />
            </div>
            <div className={`transition-colors ${isMaterialsLocked ? 'text-gray-300' : 'text-gray-300 group-hover:text-[#D4A017]'}`}>→</div>
          </div>
          <h3 className={`text-xl font-black text-[#003366] mb-2 uppercase tracking-tight ${isMaterialsLocked ? 'text-gray-400' : ''}`}>Central de Materiais</h3>
          <p className={`text-xs text-gray-500 font-medium ${isMaterialsLocked ? 'text-gray-400' : ''}`}>Acesse resumos, roteiros de aulas e materiais extras.</p>
          {isLockedHere('materials') && (
            <div className="absolute top-6 right-6 bg-red-500/90 text-white px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1 z-10">
              <Lock size={12}/> Bloqueado
            </div>
          )}
        </button>
      </div>
    </div>
  );
};

export default DisciplineView;
