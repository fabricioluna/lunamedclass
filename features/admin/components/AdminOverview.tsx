import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { OsceStation, Period, Question, SimulationInfo } from '../../../types';
import { fetchUserLabels } from '../../../services/adminService';
import { countBankDrafts } from '../../../services/bankService';
import { fetchMonthSummary } from '../../../services/plantaoService';
import { listVips } from '../../../services/vipService';
import { contentMap, isGap, VIP_WARNING_DAYS, vipsExpiringSoon } from '../../../utils/adminOverview';
import { formatBrl } from '../../../utils/aiModels';

export type OverviewTarget = 'reports' | 'users' | 'classification' | 'bank' | 'questions' | 'osce';

interface AdminOverviewProps {
  openReports: number;
  pendingRequests: number;
  unclassified: number;
  questions: Question[];
  stations: OsceStation[];
  disciplines: SimulationInfo[];
  periods: Period[];
  onOpen: (tab: OverviewTarget) => void;
}

interface RemoteData {
  drafts: number | null;
  month: { attendances: number; costUsd: number } | null;
  vips: { label: string; until: Date }[] | null;
}

// Cada número vem de uma leitura própria: se uma falhar, as outras continuam aparecendo.
const settle = async <T,>(promise: Promise<T>): Promise<T | null> => {
  try {
    return await promise;
  } catch (error) {
    console.error('Erro ao montar a visão geral:', error);
    return null;
  }
};

const loadVips = async () => {
  const soon = vipsExpiringSoon(await listVips(), new Date());
  const labels = await fetchUserLabels(soon.map((v) => v.uid));
  return soon.map((v) => ({ label: labels[v.uid], until: v.validUntil }));
};

const Count: React.FC<{ value: number | null; onOpen: () => void }> = ({ value, onOpen }) =>
  value === null ? <span className="text-gray-500">não se aplica</span>
    : value === 0 ? <button onClick={onOpen} className="font-black text-red-600 hover:underline">nenhuma</button>
    : <span className="font-bold text-gray-700">{value}</span>;

const AdminOverview: React.FC<AdminOverviewProps> = ({ openReports, pendingRequests, unclassified, questions, stations, disciplines, periods, onOpen }) => {
  const [remote, setRemote] = useState<RemoteData>({ drafts: null, month: null, vips: null });
  const [onlyGaps, setOnlyGaps] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([settle(countBankDrafts()), settle(fetchMonthSummary(new Date())), settle(loadVips())])
      .then(([drafts, month, vips]) => { if (!cancelled) setRemote({ drafts, month, vips }); });
    return () => { cancelled = true; };
  }, []);

  const cells = useMemo(() => contentMap(disciplines, questions, stations), [disciplines, questions, stations]);
  const rows = onlyGaps ? cells.filter(isGap) : cells;

  const tasks: { count: number; text: string; tab: OverviewTarget }[] = [
    { count: openReports, text: openReports === 1 ? 'erro reportado por aluno' : 'erros reportados por alunos', tab: 'reports' },
    { count: remote.vips?.length ?? 0, text: `VIP vencendo em até ${VIP_WARNING_DAYS} dias`, tab: 'users' },
    { count: pendingRequests, text: pendingRequests === 1 ? 'pedido de troca de período' : 'pedidos de troca de período', tab: 'users' },
    { count: remote.drafts ?? 0, text: remote.drafts === 1 ? 'rascunho do banco para revisar' : 'rascunhos do banco para revisar', tab: 'bank' },
    { count: unclassified, text: unclassified === 1 ? 'questão sem classificação' : 'questões sem classificação', tab: 'classification' },
  ];
  const open = tasks.filter((t) => t.count > 0);

  return (
    <div className="space-y-6">
      <section className="bg-white p-6 md:p-8 rounded-3xl border border-gray-100 shadow-sm">
        <h2 className="text-xl font-black text-[#003366]">Precisa da sua atenção</h2>
        {open.length === 0 ? <p className="mt-3 text-sm text-gray-600">Nada pendente agora.</p> : (
          <ul className="mt-3 divide-y divide-gray-100">
            {open.map((t) => (
              <li key={t.text}>
                <button onClick={() => onOpen(t.tab)} className="w-full py-4 flex items-center gap-4 text-left hover:text-[#8a6500] text-[#003366]">
                  <span className="text-2xl font-black min-w-[3.5rem] tabular-nums">{t.count.toLocaleString('pt-BR')}</span>
                  <span className="flex-grow text-sm font-bold">{t.text}</span>
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!!remote.vips?.length && (
          <p className="mt-3 text-xs text-gray-600">Vencem em breve: {remote.vips.map((v) => `${v.label} (${v.until.toLocaleDateString('pt-BR')})`).join(', ')}.</p>
        )}
        {remote.month && (
          <p className="mt-4 pt-4 border-t border-gray-100 text-sm text-gray-600">
            Plantão Virtual neste mês: {remote.month.attendances} {remote.month.attendances === 1 ? 'atendimento' : 'atendimentos'} de alunos, custo de IA de {formatBrl(remote.month.costUsd)}.
          </p>
        )}
      </section>

      <section className="bg-white p-6 md:p-8 rounded-3xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-black text-[#003366]">Mapa de conteúdo</h2>
          <label className="flex items-center gap-2 text-sm font-bold text-gray-600">
            <input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} className="w-4 h-4 accent-[#003366]" /> Só onde falta
          </label>
        </div>
        {rows.length === 0 ? <p className="mt-3 text-sm text-gray-600">Nenhuma lacuna: toda disciplina tem questões, e toda HabMed tem estações.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="hidden sm:table-cell py-2 pr-4">Período</th><th className="py-2 pr-4">Disciplina</th><th className="py-2 pr-4">Questões</th><th className="py-2">OSCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((c) => (
                  <tr key={`${c.disciplineId}-${c.unit}`}>
                    <td className="hidden sm:table-cell py-2 pr-4 text-gray-600">{periods.find((p) => p.id === c.periodId)?.name ?? c.periodId}</td>
                    <td className="py-2 pr-4 font-bold text-[#003366]">{c.title}{c.unit && ` ${c.unit}`}</td>
                    <td className="py-2 pr-4"><Count value={c.questions} onOpen={() => onOpen('questions')} /></td>
                    <td className="py-2"><Count value={c.stations} onOpen={() => onOpen('osce')} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminOverview;
