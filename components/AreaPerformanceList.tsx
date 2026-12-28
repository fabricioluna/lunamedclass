import React from 'react';
import { MIN_ANSWERS_TO_JUDGE, percent, type AreaPerformance, type PerformanceRow } from '../utils/areaPerformance';

interface AreaPerformanceListProps {
  rows: AreaPerformance[];
  renderAction?: (area: AreaPerformance) => React.ReactNode;
}

const barColor = (row: PerformanceRow) => {
  if (row.total < MIN_ANSWERS_TO_JUDGE) return 'bg-gray-300';
  const pct = percent(row);
  return pct >= 70 ? 'bg-green-500' : pct >= 50 ? 'bg-[#D4A017]' : 'bg-red-500';
};

const AreaPerformanceList: React.FC<AreaPerformanceListProps> = ({ rows, renderAction }) => (
  <div className="divide-y divide-gray-100">
    {rows.map((area) => (
      <details key={area.id} className="py-4 group">
        <summary className="cursor-pointer list-none">
          <span className="flex justify-between gap-4 text-sm font-bold text-[#003366]">
            <span>{area.label}</span>
            <span className="shrink-0">{percent(area)}% <span className="text-gray-500 font-medium">({area.correct} de {area.total})</span></span>
          </span>
          <span className="block mt-2 h-2 rounded-full bg-gray-100 overflow-hidden">
            <span className={`block h-full rounded-full ${barColor(area)}`} style={{ width: `${percent(area)}%` }} />
          </span>
          <span className="flex justify-between items-center gap-4 mt-2 text-xs text-gray-500">
            <span>{area.total < MIN_ANSWERS_TO_JUDGE ? 'Poucas respostas para avaliar.' : area.subareas.length > 0 ? 'Toque para ver as subáreas' : ''}</span>
            {renderAction?.(area)}
          </span>
        </summary>
        <ul className="mt-3 pl-4 border-l-2 border-gray-100 space-y-2">
          {area.subareas.map((s) => (
            <li key={s.id} className="flex justify-between gap-4 text-xs text-gray-700">
              <span className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full shrink-0 ${barColor(s)}`} />{s.label}</span>
              <span className="shrink-0 font-bold">{percent(s)}% ({s.correct} de {s.total})</span>
            </li>
          ))}
        </ul>
      </details>
    ))}
  </div>
);

export default AreaPerformanceList;
