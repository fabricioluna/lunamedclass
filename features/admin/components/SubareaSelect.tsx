import React from 'react';
import { SubareaConhecimento } from '../../../types';
import { groupByArea } from '../../../utils/classification';

interface SubareaSelectProps {
  value: string;
  onChange: (subareaId: string) => void;
  subareas: SubareaConhecimento[];
  emptyLabel: string;
  label: string; // lido por leitor de tela
  className?: string;
}

// Um seletor só, com as subáreas agrupadas pela área: escolher a subárea já define a área.
const SubareaSelect: React.FC<SubareaSelectProps> = ({ value, onChange, subareas, emptyLabel, label, className }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={className}>
    <option value="">{emptyLabel}</option>
    {groupByArea(subareas).filter((g) => g.subareas.length > 0).map(({ area, subareas: items }) => (
      <optgroup key={area.id} label={area.label}>
        {items.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </optgroup>
    ))}
  </select>
);

export default SubareaSelect;
