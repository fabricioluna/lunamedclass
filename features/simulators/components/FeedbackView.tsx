import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, FileText, Loader2, Search, type LucideIcon } from 'lucide-react';
import { boldSpans, parseFeedback, type FeedbackKind } from '../../../utils/feedbackSections';

// Feedback do preceptor em seções coloridas (pedido do usuário em 2026-12-15). Serve ao admin hoje e
// à tela do aluno depois.

const STYLE: Record<FeedbackKind, { icon: LucideIcon; box: string; title: string; dot: string }> = {
  bem: { icon: CheckCircle2, box: 'bg-emerald-50 border-emerald-200', title: 'text-emerald-800', dot: 'bg-emerald-500' },
  faltou: { icon: Search, box: 'bg-amber-50 border-amber-200', title: 'text-amber-800', dot: 'bg-amber-500' },
  perigo: { icon: AlertTriangle, box: 'bg-red-50 border-red-200', title: 'text-red-800', dot: 'bg-red-500' },
  proximo: { icon: ArrowRight, box: 'bg-blue-50 border-blue-200', title: 'text-blue-800', dot: 'bg-blue-500' },
  geral: { icon: ClipboardList, box: 'bg-gray-50 border-gray-200', title: 'text-[#003366]', dot: 'bg-gray-400' },
};

interface Props {
  feedback: string;
  onDownloadPdf?: () => void;
  downloading?: boolean;
}

const FeedbackView: React.FC<Props> = ({ feedback, onDownloadPdf, downloading }) => {
  const sections = parseFeedback(feedback);
  return (
    <div className="rounded-2xl border-2 border-[#003366]/10 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-black text-[#003366] uppercase tracking-tight">Feedback do preceptor</h4>
        {onDownloadPdf && (
          <button
            onClick={onDownloadPdf}
            disabled={downloading}
            className="flex items-center gap-1.5 bg-[#003366] text-white px-3 py-1.5 rounded-lg font-black text-[10px] uppercase tracking-widest disabled:opacity-50"
          >
            {downloading ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />} Feedback em PDF
          </button>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {sections.map((section, i) => {
          const style = STYLE[section.kind];
          const Icon = style.icon;
          return (
            <section key={`${section.kind}-${i}`} className={`rounded-xl border p-3 ${style.box} ${section.kind === 'geral' ? 'md:col-span-2' : ''}`}>
              <h5 className={`flex items-center gap-1.5 text-xs font-black uppercase tracking-wide mb-2 ${style.title}`}>
                <Icon size={14} /> {section.title}
              </h5>
              <ul className="space-y-1.5">
                {section.items.map((item, j) => (
                  <li key={j} className="flex gap-2 text-xs leading-relaxed text-gray-700">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                    <span>
                      {boldSpans(item).map((span, k) => (span.bold ? <strong key={k} className="text-gray-900">{span.text}</strong> : <React.Fragment key={k}>{span.text}</React.Fragment>))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default FeedbackView;
