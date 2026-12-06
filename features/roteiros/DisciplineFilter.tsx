import React from 'react';
import { useData } from '../../contexts/DataContext';
import { disciplineFilterOptions } from '../../utils/roteiroClass';

// Filtro por UC (chips), só com as UCs que aparecem na lista. Some quando não há o que filtrar.
const DisciplineFilter: React.FC<{
  items: { disciplineId?: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
}> = ({ items, value, onChange }) => {
  const { disciplines } = useData();
  const options = disciplineFilterOptions(items, disciplines);
  if (options.length < 2) return null;
  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${active ? 'bg-[#003366] text-white border-[#003366]' : 'bg-white text-[#003366] border-gray-200 hover:border-[#D4A017]'}`;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button onClick={() => onChange(null)} className={chip(value === null)}>Todas as UCs</button>
      {options.map((o) => (
        <button key={o.id || 'sem-uc'} onClick={() => onChange(o.id)} className={chip(value === o.id)} title={o.label}>
          <span className="block max-w-[220px] truncate">{o.label}</span>
        </button>
      ))}
    </div>
  );
};

export default DisciplineFilter;
