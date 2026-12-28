import React, { useState } from 'react';
import { QuestionReport, SimulationInfo } from '../../../types';
import { deleteReport, setReportStatus } from '../../../services/reportsService';
import { REPORT_REASONS, REPORT_SOURCES } from '../../../utils/reports';

interface AdminReportsProps {
  reports: QuestionReport[];
  disciplines: SimulationInfo[];
}

const AdminReports: React.FC<AdminReportsProps> = ({ reports, disciplines }) => {
  const [showResolved, setShowResolved] = useState(false);
  const visible = reports.filter((r) => (r.status === 'resolved') === showResolved);

  const attempt = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      console.error('Erro ao alterar o aviso:', error);
      alert('Não foi possível gravar agora. Tente de novo.');
    }
  };

  return (
    <section className="bg-white p-6 md:p-8 rounded-3xl border border-gray-100 shadow-sm">
      <h2 className="text-xl font-black text-[#003366]">Erros reportados pelos alunos</h2>
      <p className="mt-1 text-sm text-gray-600">Copie um pedaço do texto para achar o item na aba dele. Depois de corrigir, marque como resolvido.</p>
      <div className="flex gap-2 my-5">
        {[false, true].map((resolved) => (
          <button key={String(resolved)} aria-pressed={showResolved === resolved} onClick={() => setShowResolved(resolved)} className={`px-4 py-2 rounded-full text-xs font-bold border-2 ${showResolved === resolved ? 'bg-[#003366] border-[#003366] text-white' : 'border-gray-200 text-gray-600'}`}>
            {resolved ? 'Resolvidos' : 'Abertos'} ({reports.filter((r) => (r.status === 'resolved') === resolved).length})
          </button>
        ))}
      </div>
      {visible.length === 0 ? <p className="py-4 text-sm text-gray-500">{showResolved ? 'Nenhum aviso resolvido.' : 'Nenhum aviso aberto.'}</p> : (
        <ul className="divide-y divide-gray-100">
          {visible.map((r) => (
            <li key={r.id} className="py-4">
              <p className="text-sm font-bold text-red-700">{REPORT_REASONS.find((x) => x.id === r.reason)?.label ?? 'Outro motivo'}</p>
              {r.comment && <p className="mt-1 text-sm text-gray-800 whitespace-pre-line break-words">"{r.comment}"</p>}
              <p className="mt-2 text-sm text-gray-600 bg-gray-50 rounded-xl p-3 break-words">{r.itemText}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                <span>
                  {[REPORT_SOURCES[r.source], disciplines.find((d) => d.id === r.disciplineId)?.title, new Date(r.createdAt).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}
                </span>
                <span className="flex gap-4 font-black">
                  <button onClick={() => void attempt(() => setReportStatus(r.id, showResolved ? 'open' : 'resolved'))} className="text-[#003366] hover:text-[#8a6500]">{showResolved ? 'Reabrir' : 'Marcar como resolvido'}</button>
                  {showResolved && <button onClick={() => void attempt(() => deleteReport(r.id))} className="text-red-600 hover:underline">Apagar</button>}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AdminReports;
