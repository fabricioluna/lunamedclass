import React from 'react';
import { AREA_IDS, AREAS, areaOf, type RoteiroArea } from '../../utils/roteiroArea';

// Escolha da área ao criar o roteiro, e filtro por área nas listas (só aparece quando a lista
// tem mais de uma área).

export const AreaPicker: React.FC<{ value: RoteiroArea; onChange: (area: RoteiroArea) => void }> = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Área">
    {AREA_IDS.map((id) => (
      <button
        key={id}
        role="radio"
        aria-checked={value === id}
        onClick={() => onChange(id)}
        className={`flex items-center gap-2 px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 ${value === id ? 'bg-[#003366] text-white border-[#003366]' : 'bg-white text-[#003366] border-gray-200 hover:border-[#D4A017]'}`}
      >
        <span className="text-base leading-none">{AREAS[id].icon}</span> {AREAS[id].label}
      </button>
    ))}
  </div>
);

export const AreaFilter: React.FC<{
  items: { area?: string }[];
  value: RoteiroArea | null;
  onChange: (area: RoteiroArea | null) => void;
}> = ({ items, value, onChange }) => {
  const present = AREA_IDS.filter((id) => items.some((i) => areaOf(i) === id));
  if (present.length < 2) return null;
  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${active ? 'bg-[#D4A017] text-[#003366] border-[#D4A017]' : 'bg-white text-[#003366] border-gray-200 hover:border-[#D4A017]'}`;
  return (
    <div className="flex flex-wrap gap-1.5">
      <button onClick={() => onChange(null)} className={chip(value === null)}>Todas as áreas</button>
      {present.map((id) => (
        <button key={id} onClick={() => onChange(id)} className={chip(value === id)}>{AREAS[id].icon} {AREAS[id].label}</button>
      ))}
    </div>
  );
};
