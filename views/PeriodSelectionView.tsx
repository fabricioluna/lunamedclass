import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { Period } from '../types';

interface PeriodSelectionViewProps {
  periods: Period[];
  onSelectPeriod: (periodId: string) => void;
}

const PeriodSelectionView: React.FC<PeriodSelectionViewProps> = ({ periods, onSelectPeriod }) => (
  <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 animate-in fade-in duration-500">
    <div className="text-center mb-10">
      <p className="text-xs font-bold text-[#8a6500] mb-2">Alunos FMS</p>
      <h1 className="text-3xl md:text-5xl font-black text-[#003366] tracking-tighter">Escolha o período</h1>
      <p className="mt-3 text-gray-500 text-sm md:text-base">Simulados teóricos, OSCE e materiais de cada disciplina.</p>
    </div>

    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {periods.map((period) => (
        <button
          key={period.id}
          onClick={() => onSelectPeriod(period.id)}
          className="group flex items-center gap-4 text-left bg-white rounded-2xl border-2 p-5 transition-all hover:border-[#D4A017] hover:shadow-md border-gray-200"
        >
          <span className="w-16 h-16 shrink-0 rounded-full bg-gray-50 border flex items-center justify-center text-3xl overflow-hidden">
            {period.crest ? <img src={period.crest} alt="" className="w-full h-full object-contain" /> : period.icon}
          </span>
          <span className="flex-grow min-w-0">
            <span className="block text-lg font-black text-[#003366]">{period.name}</span>
            <span className="block text-xs text-gray-600 leading-relaxed mt-1">{period.description}</span>
          </span>
          <ArrowRight size={18} className="shrink-0 text-[#D4A017] group-hover:translate-x-1 transition-transform" />
        </button>
      ))}
    </div>
  </div>
);

export default PeriodSelectionView;
