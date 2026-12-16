import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, FlaskConical, LifeBuoy, Loader2, MessageSquare, RotateCcw, Send, Square } from 'lucide-react';
import { callSimulado, fetchComparisonCase } from '../../../services/aiModelsService';
import { findAiModel, formatBrl, type AiModelsConfig } from '../../../utils/aiModels';
import { SIM_CASES, SIM_DOOR_LABELS, type SimCaseInfo, type SimDoor } from '../../../utils/simComparison';
import {
  applyFreeFeedback, applyFreeHelp, applyFreeTurn, budgetState, closeForFeedback, freeCostUsd, freeSessionResult, helpCount, helpRequest, isHelpEvent,
  MAX_FREE_HELPS, MAX_FREE_TURNS, newFreeSession, pendingRequest, type FreeSession,
} from '../../../utils/freeSim';
import { buildSimReport } from '../../../utils/simReport';
import { buildAttendanceReport } from '../../../utils/simAttendanceReport';
import FeedbackView from '../../simulators/components/FeedbackView';
import {
  EXAM_CATEGORY_LABELS, findCatalogExam, resolveExamResult, searchCatalog, type ExamCategory, type ExamDefaults,
} from '../../../utils/examCatalog';
import { examImageForEvent, interpretationEvent, interpretationKey, isInterpretationEvent, SIM_CASE_IMAGES, simMood } from '../../../utils/simImages';

// Atendimento livre (pedido do usuário em 2026-12-15, só admin por enquanto): o admin digita como
// aluno, pede exames por botão e vê paciente e preceptor como o aluno veria. A resposta descartada
// do paciente aparece só aqui, para o teste.

interface Props {
  models: AiModelsConfig;
}

// Ficha antiga sem padrão (não deve acontecer): melhor um aviso neutro do que nenhum resultado.
const FALLBACK_EXAM_DEFAULTS: ExamDefaults = {
  'beira-leito': 'Sem alterações relevantes.', ecg: 'Sem resultado disponível.', laboratorio: 'Sem resultado disponível.', imagem: 'Sem resultado disponível.',
};

const modelLabel = (id: string) => findAiModel(id)?.label ?? id;

const AdminFreeSim: React.FC<Props> = ({ models }) => {
  const [caseId, setCaseId] = useState(SIM_CASES[0].id);
  const [info, setInfo] = useState<SimCaseInfo | null>(null);
  const [session, setSession] = useState<FreeSession>(newFreeSession);
  const [runModels, setRunModels] = useState<AiModelsConfig>(models);
  const [startedAt, setStartedAt] = useState('');
  const [text, setText] = useState('');
  const [showExams, setShowExams] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [examQuery, setExamQuery] = useState('');
  const [busy, setBusy] = useState<'' | 'start' | 'turn' | 'feedback' | 'help'>('');
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [session.turns.length, session.pendingEvents.length, session.feedback]);

  const finished = session.feedback !== '';
  const budget = budgetState(freeCostUsd(session, runModels));
  const overBudget = budget === 'esgotado';
  const turnsLeft = overBudget ? 0 : MAX_FREE_TURNS - session.turns.length;

  const start = async () => {
    setBusy('start');
    setError('');
    try {
      const { info: loaded } = await fetchComparisonCase(caseId);
      setInfo(loaded);
      setSession(newFreeSession());
      setRunModels(models);
      setStartedAt(new Date().toISOString());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const send = async () => {
    const studentText = text.trim();
    if (!info || !studentText || busy || finished || turnsLeft <= 0) return;
    setBusy('turn');
    setError('');
    try {
      const { history, notes } = pendingRequest(session, studentText);
      const [patient, checkpoint] = await Promise.all([
        callSimulado('patient', info.id, history, notes, runModels, 'free'),
        callSimulado('checkpoint', info.id, history, notes, runModels, 'free'),
      ]);
      setSession((prev) => applyFreeTurn(prev, studentText, patient, checkpoint));
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const finish = async (byBudget = false) => {
    if (!info || session.turns.length === 0 || busy) return;
    setBusy('feedback');
    setError('');
    try {
      // Só troca a sessão quando o feedback chega: se der erro, tudo fica como estava e dá para tentar de novo.
      const closed = closeForFeedback(session, byBudget);
      const feedback = await callSimulado('feedback', info.id, closed.history, closed.notes, runModels, 'free');
      setSession(applyFreeFeedback(closed, feedback));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  // Teto de custo: chegou ao limite, o plantão se encerra sozinho e já gera o feedback.
  useEffect(() => {
    if (overBudget && !finished && busy === '' && !error && session.turns.length > 0) void finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overBudget, finished, busy, error, session.turns.length]);

  const askHelp = async () => {
    if (!info || busy || finished || overBudget || helpCount(session) >= MAX_FREE_HELPS) return;
    setBusy('help');
    setError('');
    try {
      const { history, notes } = helpRequest(session);
      const help = await callSimulado('help', info.id, history, notes, runModels, 'free');
      setSession((prev) => applyFreeHelp(prev, help));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  const addEvent = (event: string) => {
    setSession((prev) => ({ ...prev, pendingEvents: [...prev.pendingEvents, event] }));
  };

  const requestCatalogExam = (examId: string) => {
    const exam = findCatalogExam(examId);
    const result = info && resolveExamResult(examId, info.exams ?? [], info.examDefaults ?? FALLBACK_EXAM_DEFAULTS);
    if (exam && result) addEvent(`${exam.label}: ${result}`);
  };

  const download = () => {
    if (!info) return;
    const report = buildSimReport([
      { info, runs: [{ comboLabel: 'Atendimento livre', models: runModels, runAt: startedAt, result: freeSessionResult(session, runModels) }] },
    ]);
    const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `atendimento-livre-${info.id}-${new Date().toISOString().slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const images = info ? SIM_CASE_IMAGES[info.id] : undefined;
  const lastTurn = session.turns[session.turns.length - 1];
  const mood = simMood(Boolean(lastTurn?.intervention), finished);

  const downloadPdf = async (kind: 'atendimento' | 'feedback') => {
    if (!info || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { downloadAttendancePdf, downloadFeedbackPdf } = await import('../../../utils/simPdf');
      const report = buildAttendanceReport(info, session, runModels, freeCostUsd(session, runModels), SIM_CASE_IMAGES[info.id], startedAt);
      const date = new Date().toISOString().slice(0, 10);
      if (kind === 'feedback') await downloadFeedbackPdf(report, `feedback-plantao-virtual-${info.id}-${date}.pdf`);
      else await downloadAttendancePdf(report, `plantao-virtual-${info.id}-${date}.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPdfBusy(false);
    }
  };

  const requested = new Set([...session.turns.flatMap((t) => (t.event ? t.event.split(' | ') : [])), ...session.pendingEvents].map((e) => e.split(':')[0]));

  const resultLine = (e: string) => {
    if (isInterpretationEvent(e) || isHelpEvent(e)) {
      return (
        <p key={e} className="bg-purple-50 border border-purple-200 rounded-lg p-2 text-xs">
          <strong>Preceptor ({isHelpEvent(e) ? 'ajuda que você pediu' : 'interpretação que você pediu'}):</strong> {e.slice(e.indexOf(':') + 2)}
        </p>
      );
    }
    const img = examImageForEvent(e, images);
    const label = e.split(':')[0];
    const canAsk = img && !finished && !requested.has(interpretationKey(label));
    return (
      <div key={e} className="bg-gray-100 rounded-lg p-2 italic text-gray-600 text-xs space-y-2">
        {/* Com imagem, o aluno lê o traçado sozinho: o laudo escrito segue só para a IA (preceptor e feedback). */}
        <p>[Resultado] {img ? `${e.split(':')[0]}: veja o traçado abaixo (clique para ampliar).` : e}</p>
        {img && (
          <a href={img} target="_blank" rel="noreferrer" title="Abrir em tamanho real">
            <img src={img} alt={label} loading="lazy" className="w-full rounded-md border bg-white" />
          </a>
        )}
        {canAsk && (
          <button
            onClick={() => addEvent(interpretationEvent(label, e.slice(label.length + 2)))}
            disabled={busy !== ''}
            className="not-italic px-3 py-1.5 rounded-lg border border-purple-300 text-purple-800 bg-white text-[11px] font-bold hover:border-purple-600 disabled:opacity-40"
          >
            Pedir ao preceptor para interpretar
          </button>
        )}
      </div>
    );
  };


  return (
    <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border shadow-sm">
      <div className="flex items-start gap-3 mb-4">
        <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl"><MessageSquare size={22} /></div>
        <div>
          <h3 className="text-xl font-black text-[#003366] uppercase tracking-tighter">Atendimento livre</h3>
          <p className="text-xs text-gray-500 font-medium mt-1 leading-relaxed">
            Você digita como aluno e pede exames pelos botões. Usa os modelos salvos acima (paciente: {modelLabel(models.patient)},
            preceptor: {modelLabel(models.preceptor)}, feedback: {modelLabel(models.feedback)}). Até {MAX_FREE_TURNS} falas por atendimento.
            Só administradores veem esta tela.
          </p>
        </div>
      </div>

      <div className="space-y-2 mb-4">
        {(Object.keys(SIM_DOOR_LABELS) as SimDoor[]).map((door) => (
          <div key={door} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-[10px] font-black uppercase tracking-widest text-gray-400">{SIM_DOOR_LABELS[door]}</span>
            {SIM_CASES.filter((c) => c.door === door).map((c) => (
              <button
                key={c.id}
                onClick={() => setCaseId(c.id)}
                disabled={busy !== ''}
                title={c.hint}
                className={`px-4 py-2 rounded-xl border-2 text-xs font-black disabled:opacity-60 ${c.id === caseId ? 'border-[#003366] bg-[#003366] text-white' : 'border-gray-200 text-[#003366]'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        ))}
        <button
          onClick={start}
          disabled={busy !== ''}
          className="flex items-center gap-2 bg-[#D4A017] text-white px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
        >
          {busy === 'start' ? <Loader2 size={14} className="animate-spin" /> : info ? <RotateCcw size={14} /> : <MessageSquare size={14} />}
          {info ? 'Recomeçar' : 'Começar atendimento'}
        </button>
      </div>

      {error && <p className="text-xs font-bold text-red-600 bg-red-50 rounded-lg p-2 mb-4">Erro: {error}</p>}

      {info && (
        <div className="space-y-4">
          {images ? (
            <div className="relative rounded-2xl overflow-hidden border">
              <img src={images.scene} alt="" className="w-full h-40 md:h-52 object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-end gap-3">
                <img
                  src={images.portraits[mood]}
                  alt={info.patientName}
                  className="w-24 h-24 md:w-32 md:h-32 rounded-2xl border-4 border-white object-cover shadow-lg transition-all"
                />
                {images.companion && (
                  <img src={images.companion.src} alt={images.companion.label} title={images.companion.label} className="w-14 h-14 md:w-16 md:h-16 rounded-xl border-2 border-white object-cover shadow" />
                )}
                <p className="text-[11px] md:text-xs text-white leading-snug">
                  <strong>{info.title.split(':')[0]}:</strong> {info.setting} Paciente: {info.patientName}.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-600 bg-gray-50 rounded-xl p-3"><strong>{info.title.split(':')[0]}:</strong> {info.setting} Paciente: {info.patientName}.</p>
          )}

          <div className="space-y-2 max-h-[32rem] overflow-y-auto pr-1 text-sm">
            {session.turns.map((t, i) => (
              <div key={i} className="space-y-1">
                {t.event?.split(' | ').map(resultLine)}
                <p className="bg-blue-50 rounded-lg p-2"><strong>Você:</strong> {t.student}</p>
                {t.intervention && <p className="bg-purple-50 border border-purple-200 rounded-lg p-2"><strong>Preceptor:</strong> {t.intervention}</p>}
                {t.patientHidden ? (
                  <p className="text-[11px] italic text-gray-400">O preceptor interrompeu antes de {info.patientName} responder. Só no teste, a resposta descartada: “{t.discardedPatient}”</p>
                ) : (
                  <p className="bg-amber-50 rounded-lg p-2"><strong>{info.patientName}:</strong> {t.patient}</p>
                )}
              </div>
            ))}
            {session.pendingEvents.map(resultLine)}
            {session.feedback && (
              <FeedbackView feedback={session.feedback} onDownloadPdf={() => void downloadPdf('feedback')} downloading={pdfBusy} />
            )}
            <div ref={endRef} />
          </div>

          {!finished && (
            <>
              <div className="border rounded-xl">
                <button
                  onClick={() => setShowExams((v) => !v)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-[#003366]"
                >
                  <FlaskConical size={12} /> {showExams ? 'Fechar lista de exames' : 'Pedir exame físico ou exames'}
                </button>
                {showExams && (
                  <div className="px-3 pb-3 space-y-3">
                    <input
                      value={examQuery}
                      onChange={(e) => setExamQuery(e.target.value)}
                      placeholder="Buscar exame (ex.: ECG, hemograma, raio-X)"
                      className="w-full p-2 bg-gray-50 rounded-lg border border-gray-200 text-xs outline-none focus:border-[#D4A017]"
                    />
                    {(Object.keys(EXAM_CATEGORY_LABELS) as ExamCategory[]).map((cat) => {
                      const list = searchCatalog(examQuery).filter((e) => e.category === cat);
                      if (list.length === 0) return null;
                      return (
                        <div key={cat}>
                          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">{EXAM_CATEGORY_LABELS[cat]}</p>
                          <div className="flex flex-wrap gap-2">
                            {list.map((exam) => (
                              <button
                                key={exam.id}
                                onClick={() => requestCatalogExam(exam.id)}
                                disabled={busy !== '' || requested.has(exam.label)}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-[11px] text-[#003366] hover:border-[#003366] disabled:opacity-40"
                              >
                                {exam.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {budget !== 'ok' && (
                <p className={`text-[11px] font-bold rounded-lg p-2 ${overBudget ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                  {overBudget
                    ? 'O plantão chegou ao limite deste atendimento. Encerrando e preparando o feedback...'
                    : 'O plantão está perto do limite deste atendimento: vá concluindo a conduta.'}
                </p>
              )}
              <div className="flex gap-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={2}
                  maxLength={1500}
                  placeholder={turnsLeft > 0 ? 'Fale com o paciente ou dê ordens à enfermagem (Enter envia)' : (overBudget ? 'Limite do atendimento atingido' : 'Limite de falas atingido: encerre o atendimento')}
                  disabled={busy !== '' || turnsLeft <= 0}
                  className="flex-1 p-3 bg-gray-50 rounded-xl border-2 border-gray-200 text-sm outline-none focus:border-[#D4A017] disabled:opacity-60"
                />
                <button
                  onClick={() => void send()}
                  disabled={busy !== '' || !text.trim() || turnsLeft <= 0}
                  className="self-stretch flex items-center gap-2 bg-[#003366] text-white px-4 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                >
                  {busy === 'turn' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!finished && (
              <button
                onClick={() => void askHelp()}
                disabled={busy !== '' || helpCount(session) >= MAX_FREE_HELPS}
                title={`Até ${MAX_FREE_HELPS} pedidos de ajuda por atendimento`}
                className="flex items-center gap-2 border-2 border-purple-700 text-purple-700 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
              >
                {busy === 'help' ? <Loader2 size={14} className="animate-spin" /> : <LifeBuoy size={14} />} Pedir ajuda ao preceptor
              </button>
            )}
            {!finished && (
              <button
                onClick={() => void finish()}
                disabled={busy !== '' || session.turns.length === 0}
                className="flex items-center gap-2 border-2 border-emerald-700 text-emerald-700 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
              >
                {busy === 'feedback' ? <Loader2 size={14} className="animate-spin" /> : <Square size={14} />} Encerrar e pedir feedback
              </button>
            )}
            <button
              onClick={download}
              disabled={busy !== '' || session.turns.length === 0}
              className="flex items-center gap-2 border-2 border-[#003366] text-[#003366] px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
            >
              <Download size={14} /> Relatório para avaliação (.md)
            </button>
            <button
              onClick={() => void downloadPdf('atendimento')}
              disabled={busy !== '' || pdfBusy || session.turns.length === 0}
              className="flex items-center gap-2 bg-[#003366] text-white px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
            >
              <FileText size={14} /> Atendimento completo em PDF
            </button>
            <span className="text-[11px] text-gray-400">
              {session.turns.length} de {MAX_FREE_TURNS} falas · {helpCount(session)} de {MAX_FREE_HELPS} ajudas · custo até agora {formatBrl(freeCostUsd(session, runModels))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFreeSim;
