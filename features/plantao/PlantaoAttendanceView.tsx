import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, FileText, FlaskConical, LifeBuoy, Loader2, Play, Send, Square } from 'lucide-react';
import VipOnly from '../roteiros/VipOnly';
import FeedbackView from '../simulators/components/FeedbackView';
import PatientMonitor from './PatientMonitor';
import { MONITOR_EXAM_ID, monitorEvent, type MonitorReading } from '../../utils/simMonitor';
import { PLANTAO_VIP_MESSAGE } from './PlantaoDoorView';
import QuotaBadge from './QuotaBadge';
import { usePlantaoQuota } from './usePlantaoQuota';
import { callAttendance, PlantaoError, requestExam, startAttendance } from '../../services/plantaoService';
import { fetchAiModelsConfig } from '../../services/aiModelsService';
import { DEFAULT_AI_MODELS, type AiModelsConfig } from '../../utils/aiModels';
import { isSimDoor, remainingAttendances } from '../../utils/plantao';
import { SIM_CASES, SIM_DOOR_LABELS, type SimCaseInfo } from '../../utils/simComparison';
import {
  applyFreeFeedback, applyFreeHelp, applyFreeTurn, budgetState, closeForFeedback, freeCostUsd, helpCount, helpRequest, isHelpEvent,
  MAX_FREE_HELPS, MAX_FREE_TURNS, newFreeSession, pendingRequest, type FreeSession,
} from '../../utils/freeSim';
import { EXAM_CATALOG, EXAM_CATEGORY_LABELS, searchCatalog, type ExamCategory } from '../../utils/examCatalog';
import {
  examImageForEvent, imageShownEvent, interpretationEvent, interpretationKey, isInterpretationEvent, SIM_CASE_IMAGES, simMood,
} from '../../utils/simImages';
import { buildAttendanceReport } from '../../utils/simAttendanceReport';

// Atendimento do aluno no Plantão Virtual (pedido do usuário em 2026-12-16). Mesma dinâmica do
// atendimento livre do admin, mas a ficha do caso nunca vem para o navegador: o servidor abre o
// atendimento (gasta 1 do limite do mês), devolve os resultados de exame um a um e confere o teto
// de custo antes de cada chamada à IA. O aviso de custo aqui é só para a tela.

type Busy = '' | 'start' | 'turn' | 'feedback' | 'help' | 'exam';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const PlantaoAttendance: React.FC = () => {
  const { door, caseId } = useParams<{ door: string; caseId: string }>();
  const entry = SIM_CASES.find((c) => c.id === caseId && c.door === door);
  const { quota, loading, isAdmin, setQuota } = usePlantaoQuota();
  const [attendanceId, setAttendanceId] = useState('');
  const [setting, setSetting] = useState('');
  const [session, setSession] = useState<FreeSession>(newFreeSession);
  const [models, setModels] = useState<AiModelsConfig>(DEFAULT_AI_MODELS);
  const [startedAt, setStartedAt] = useState('');
  const [text, setText] = useState('');
  const [showExams, setShowExams] = useState(false);
  const [examQuery, setExamQuery] = useState('');
  const [busy, setBusy] = useState<Busy>('');
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false); // atendimento encerrado/perdido no servidor
  const [budgetHit, setBudgetHit] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [monitor, setMonitor] = useState<MonitorReading | null>(null);
  const [monitorChanged, setMonitorChanged] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const started = attendanceId !== '';
  const finished = session.feedback !== '';
  const inProgress = started && !finished && !blocked;
  const overBudget = budgetHit || budgetState(freeCostUsd(session, models)) === 'esgotado';
  const nearBudget = !overBudget && budgetState(freeCostUsd(session, models)) === 'perto';
  const turnsLeft = overBudget ? 0 : MAX_FREE_TURNS - session.turns.length;

  useEffect(() => {
    if (!monitorChanged) return;
    const id = window.setTimeout(() => setMonitorChanged(false), 6000);
    return () => window.clearTimeout(id);
  }, [monitorChanged]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [session.turns.length, session.pendingEvents.length, session.feedback]);

  // Sair no meio perde o atendimento, que já contou no mês: o navegador pergunta antes.
  useEffect(() => {
    if (!inProgress) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [inProgress]);

  const handleError = (e: unknown) => {
    if (e instanceof PlantaoError && e.code === 'plantao-budget') {
      setBudgetHit(true);
      return;
    }
    if (e instanceof PlantaoError && (e.code === 'plantao-closed' || e.code === 'plantao-attendance')) setBlocked(true);
    setError(errorText(e));
  };

  const start = async () => {
    if (!entry || busy) return;
    setBusy('start');
    setError('');
    try {
      const [opened, saved] = await Promise.all([startAttendance(entry.id), fetchAiModelsConfig().catch(() => DEFAULT_AI_MODELS)]);
      setAttendanceId(opened.attendanceId);
      setSetting(opened.case.setting);
      setModels(saved);
      setSession(newFreeSession());
      setMonitor(null);
      setStartedAt(new Date().toISOString());
      if (opened.limit !== null) setQuota({ used: opened.used, limit: opened.limit });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  const send = async () => {
    const studentText = text.trim();
    if (!entry || !studentText || busy || !inProgress || turnsLeft <= 0) return;
    setBusy('turn');
    setError('');
    try {
      const { history, notes } = pendingRequest(session, studentText);
      const [patient, checkpoint] = await Promise.all([
        callAttendance('patient', attendanceId, entry.id, history, notes),
        callAttendance('checkpoint', attendanceId, entry.id, history, notes, monitor !== null),
      ]);
      setSession((prev) => applyFreeTurn(prev, studentText, patient, checkpoint));
      // O preceptor reavalia o estado do paciente a cada fala: se os números mudaram, o monitor
      // atualiza e a mudança entra na conversa (paciente, preceptor e feedback ficam sabendo).
      if (monitor && checkpoint.monitor && checkpoint.monitor.state !== monitor.state) {
        const next = checkpoint.monitor;
        setMonitor(next);
        setMonitorChanged(true);
        addEvent(monitorEvent(next.vitals, true));
      }
      setText('');
    } catch (e) {
      handleError(e);
    } finally {
      setBusy('');
    }
  };

  const finish = async (byBudget = false) => {
    if (!entry || session.turns.length === 0 || busy || !inProgress) return;
    setBusy('feedback');
    setError('');
    try {
      // Só troca a sessão quando o feedback chega: se der erro, tudo fica como estava e dá para tentar de novo.
      const closed = closeForFeedback(session, byBudget);
      const feedback = await callAttendance('feedback', attendanceId, entry.id, closed.history, closed.notes);
      setSession(applyFreeFeedback(closed, feedback));
    } catch (e) {
      handleError(e);
    } finally {
      setBusy('');
    }
  };

  // Chegou ao teto do atendimento: encerra sozinho e já gera o feedback.
  useEffect(() => {
    if (overBudget && inProgress && busy === '' && !error && session.turns.length > 0) void finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overBudget, inProgress, busy, error, session.turns.length]);

  const askHelp = async () => {
    if (!entry || busy || !inProgress || overBudget || helpCount(session) >= MAX_FREE_HELPS) return;
    setBusy('help');
    setError('');
    try {
      const { history, notes } = helpRequest(session);
      const help = await callAttendance('help', attendanceId, entry.id, history, notes);
      setSession((prev) => applyFreeHelp(prev, help));
    } catch (e) {
      handleError(e);
    } finally {
      setBusy('');
    }
  };

  const addEvent = (event: string) => setSession((prev) => ({ ...prev, pendingEvents: [...prev.pendingEvents, event] }));

  const orderExam = async (examId: string, interpret = false) => {
    if (!entry || busy || !inProgress) return;
    setBusy('exam');
    setError('');
    try {
      const exam = await requestExam(attendanceId, entry.id, examId, interpret);
      if (exam.monitor) setMonitor(exam.monitor);
      if (interpret) addEvent(interpretationEvent(exam.label, exam.result ?? ''));
      else addEvent(exam.hasImage || exam.result === null ? imageShownEvent(exam.label) : `${exam.label}: ${exam.result}`);
    } catch (e) {
      handleError(e);
    } finally {
      setBusy('');
    }
  };

  const images = entry ? SIM_CASE_IMAGES[entry.id] : undefined;
  const info: SimCaseInfo | null = entry
    ? {
        id: entry.id, title: `${SIM_DOOR_LABELS[entry.door]}: ${entry.patientName}`, setting: setting || entry.complaint, reviewStatus: '',
        patientName: entry.patientName, patientFacts: '', personality: '', clinicalTruth: '', roteiro: [],
      }
    : null;

  const downloadPdf = async (kind: 'atendimento' | 'feedback') => {
    if (!info || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { downloadAttendancePdf, downloadFeedbackPdf } = await import('../../utils/simPdf');
      const report = {
        ...buildAttendanceReport(info, session, models, freeCostUsd(session, models), images, startedAt),
        adminNote: 'Plantão Virtual Luna MedClass. Paciente, preceptor e feedback gerados por inteligência artificial: use como estudo, não como conduta oficial.',
      };
      const date = new Date().toISOString().slice(0, 10);
      if (kind === 'feedback') await downloadFeedbackPdf(report, `feedback-plantao-virtual-${date}.pdf`);
      else await downloadAttendancePdf(report, `plantao-virtual-${date}.pdf`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPdfBusy(false);
    }
  };

  if (!isSimDoor(door) || !entry || !info) return <Navigate to="/simulators" replace />;

  const mood = simMood(Boolean(session.turns[session.turns.length - 1]?.intervention), finished);
  const requested = new Set([...session.turns.flatMap((t) => (t.event ? t.event.split(' | ') : [])), ...session.pendingEvents].map((e) => e.split(':')[0]));
  const noneLeft = !isAdmin && quota !== null && remainingAttendances(quota.used, quota.limit) === 0;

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
    const examId = EXAM_CATALOG.find((x) => x.label === label)?.id;
    const canAsk = img && examId && inProgress && !requested.has(interpretationKey(label));
    return (
      <div key={e} className="bg-gray-100 rounded-lg p-2 italic text-gray-600 text-xs space-y-2">
        <p>[Resultado] {img ? `${label}: veja o traçado abaixo (clique para ampliar).` : e}</p>
        {img && (
          <a href={img} target="_blank" rel="noreferrer" title="Abrir em tamanho real">
            <img src={img} alt={label} loading="lazy" className="w-full rounded-md border bg-white" />
          </a>
        )}
        {canAsk && (
          <button
            onClick={() => void orderExam(examId, true)}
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
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-4">
        <Link to={`/plantao/${door}`} className="inline-flex items-center gap-1 text-xs font-bold text-[#003366]">
          <ArrowLeft size={14} /> {SIM_DOOR_LABELS[door]}
        </Link>

        {images ? (
          <div className="relative rounded-2xl overflow-hidden border">
            <img src={images.scene} alt="" className="w-full h-44 md:h-56 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-end gap-3">
              <img src={images.portraits[mood]} alt={entry.patientName} className="w-24 h-24 md:w-32 md:h-32 rounded-2xl border-4 border-white object-cover shadow-lg" />
              {images.companion && (
                <img src={images.companion.src} alt={images.companion.label} title={images.companion.label} className="w-14 h-14 md:w-16 md:h-16 rounded-xl border-2 border-white object-cover shadow" />
              )}
              <p className="text-[11px] md:text-xs text-white leading-snug">
                <strong>{entry.patientName}</strong>, {started ? setting : entry.complaint}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-600 bg-white rounded-xl p-3 border"><strong>{entry.patientName}</strong>, {started ? setting : entry.complaint}</p>
        )}

        {error && <p className="text-xs font-bold text-red-600 bg-red-50 rounded-lg p-2">{error}</p>}

        {!started && (
          <div className="bg-white rounded-2xl border p-6 space-y-3">
            <h3 className="text-lg font-black text-[#003366] uppercase tracking-tight">Antes de começar</h3>
            <ul className="text-sm text-gray-600 space-y-1 list-disc pl-5">
              <li>Converse com o paciente digitando, como numa consulta de verdade.</li>
              <li>Peça exame físico e exames pela lista. Prescrições e orientações, escreva na conversa.</li>
              <li>O preceptor acompanha: ele interrompe se você puser o paciente em risco, e você pode pedir ajuda até {MAX_FREE_HELPS} vezes.</li>
              <li>No fim, clique em “Encerrar e pedir feedback”. Se sair da página no meio, o atendimento se perde e conta no mês.</li>
            </ul>
            <QuotaBadge quota={quota} loading={loading} isAdmin={isAdmin} />
            <button
              onClick={() => void start()}
              disabled={busy !== '' || noneLeft || loading}
              className="flex items-center gap-2 bg-[#D4A017] text-white px-5 py-3 rounded-xl font-black text-[11px] uppercase tracking-widest disabled:opacity-40"
            >
              {busy === 'start' ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
              {isAdmin ? 'Iniciar atendimento' : 'Iniciar atendimento (usa 1 do mês)'}
            </button>
          </div>
        )}

        {started && monitor && <PatientMonitor vitals={monitor.vitals} changed={monitorChanged} />}

        {started && (
          <div className="bg-white rounded-2xl border p-4 md:p-6 space-y-4">
            <div className="space-y-2 max-h-[34rem] overflow-y-auto pr-1 text-sm">
              {session.turns.length === 0 && session.pendingEvents.length === 0 && (
                <p className="text-xs text-gray-400 italic">{entry.patientName} está à sua frente. Comece a consulta.</p>
              )}
              {session.turns.map((t, i) => (
                <div key={i} className="space-y-1">
                  {t.event?.split(' | ').map(resultLine)}
                  <p className="bg-blue-50 rounded-lg p-2"><strong>Você:</strong> {t.student}</p>
                  {t.intervention && <p className="bg-purple-50 border border-purple-200 rounded-lg p-2"><strong>Preceptor:</strong> {t.intervention}</p>}
                  {!t.patientHidden && <p className="bg-amber-50 rounded-lg p-2"><strong>{entry.patientName}:</strong> {t.patient}</p>}
                </div>
              ))}
              {session.pendingEvents.map(resultLine)}
              {busy === 'feedback' && (
                <p className="text-xs text-gray-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> O preceptor está preparando o seu feedback...</p>
              )}
              {finished && <FeedbackView feedback={session.feedback} onDownloadPdf={() => void downloadPdf('feedback')} downloading={pdfBusy} />}
              <div ref={endRef} />
            </div>

            {inProgress && (
              <>
                <div className="border rounded-xl">
                  <button
                    onClick={() => setShowExams((v) => !v)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-[#003366]"
                  >
                    <FlaskConical size={12} /> {showExams ? 'Fechar lista de exames' : 'Pedir exame físico ou exames'}
                    {busy === 'exam' && <Loader2 size={12} className="animate-spin" />}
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
                                  onClick={() => void orderExam(exam.id)}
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
                {(nearBudget || overBudget) && (
                  <p className={`text-[11px] font-bold rounded-lg p-2 ${overBudget ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                    {overBudget
                      ? 'Este atendimento chegou ao limite. Encerrando e preparando o feedback...'
                      : 'O atendimento está perto do limite: vá concluindo a conduta.'}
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
                    placeholder={turnsLeft > 0 ? 'Fale com o paciente ou dê ordens à enfermagem (Enter envia)' : 'Limite de falas atingido: encerre o atendimento'}
                    disabled={busy !== '' || turnsLeft <= 0}
                    className="flex-1 p-3 bg-gray-50 rounded-xl border-2 border-gray-200 text-sm outline-none focus:border-[#D4A017] disabled:opacity-60"
                  />
                  <button
                    onClick={() => void send()}
                    disabled={busy !== '' || !text.trim() || turnsLeft <= 0}
                    aria-label="Enviar"
                    className="self-stretch flex items-center gap-2 bg-[#003366] text-white px-4 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                  >
                    {busy === 'turn' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  </button>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {inProgress && door === 'emergencia' && !monitor && (
                <button
                  onClick={() => void orderExam(MONITOR_EXAM_ID)}
                  disabled={busy !== ''}
                  className="flex items-center gap-2 border-2 border-[#003366] text-[#003366] px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                >
                  {busy === 'exam' ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />} Monitorizar o paciente
                </button>
              )}
              {inProgress && (
                <button
                  onClick={() => void askHelp()}
                  disabled={busy !== '' || overBudget || helpCount(session) >= MAX_FREE_HELPS}
                  className="flex items-center gap-2 border-2 border-purple-700 text-purple-700 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                >
                  {busy === 'help' ? <Loader2 size={14} className="animate-spin" /> : <LifeBuoy size={14} />} Pedir ajuda ao preceptor
                </button>
              )}
              {inProgress && (
                <button
                  onClick={() => void finish()}
                  disabled={busy !== '' || session.turns.length === 0}
                  className="flex items-center gap-2 border-2 border-emerald-700 text-emerald-700 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                >
                  {busy === 'feedback' ? <Loader2 size={14} className="animate-spin" /> : <Square size={14} />} Encerrar e pedir feedback
                </button>
              )}
              {finished && (
                <button
                  onClick={() => void downloadPdf('atendimento')}
                  disabled={pdfBusy}
                  className="flex items-center gap-2 bg-[#003366] text-white px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-40"
                >
                  <FileText size={14} /> Atendimento completo em PDF
                </button>
              )}
              {finished && (
                <Link to={`/plantao/${door}`} className="text-[11px] font-black uppercase tracking-widest text-[#D4A017]">Atender outro paciente</Link>
              )}
              {inProgress && (
                <span className="text-[11px] text-gray-400">
                  {session.turns.length} de {MAX_FREE_TURNS} falas · {helpCount(session)} de {MAX_FREE_HELPS} ajudas
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const PlantaoAttendanceView: React.FC = () => (
  <VipOnly message={PLANTAO_VIP_MESSAGE}><PlantaoAttendance /></VipOnly>
);

export default PlantaoAttendanceView;
