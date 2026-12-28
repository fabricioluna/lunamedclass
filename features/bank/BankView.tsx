import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { BankQuestion } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { fetchBankIndex, fetchBankProgress, fetchBankQuestions, resetBankProgress, saveBankAnswers, setBankMark } from '../../services/bankService';
import { saveQuizResult } from '../../services/resultsService';
import {
  currentAnswer, emptyBankProgress, nextAnswerState, parseBankSession,
  type BankAnswerState, type BankIndexEntry, type BankProgress, type BankSession, type Confidence,
} from '../../utils/questionBank';
import VipOnly from '../roteiros/VipOnly';
import BankPlayer from './BankPlayer';
import BankSetup from './BankSetup';
import BankSummary from './BankSummary';

const VIP_MESSAGE = 'O banco de questões, no estilo do Enamed e da residência, é um recurso VIP. Para virar VIP, fale com o administrador.';

const Bank: React.FC = () => {
  const { currentUser } = useAuth();
  const { subareasConhecimento } = useData();
  const uid = currentUser?.uid ?? '';
  const sessionKey = `bank_session_${uid}`;

  const [entries, setEntries] = useState<BankIndexEntry[] | null>(null);
  const [progress, setProgress] = useState<BankProgress>(emptyBankProgress);
  const [loadError, setLoadError] = useState(false);
  const [saved, setSaved] = useState<BankSession | null>(() => parseBankSession(localStorage.getItem(sessionKey)));
  const [active, setActive] = useState<{ session: BankSession; questions: BankQuestion[]; finished: boolean } | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!uid) return;
    setLoadError(false);
    try {
      const [index, own] = await Promise.all([fetchBankIndex(), fetchBankProgress(uid)]);
      setEntries(index);
      setProgress(own);
    } catch (error) {
      console.error('Erro ao abrir o banco de questões:', error);
      setLoadError(true);
    }
  }, [uid]);

  useEffect(() => { void load(); }, [load]);

  const persist = (session: BankSession | null) => {
    setSaved(session);
    try {
      if (session) localStorage.setItem(sessionKey, JSON.stringify(session));
      else localStorage.removeItem(sessionKey);
    } catch (error) {
      console.warn('O treino não pôde ser guardado neste navegador:', error);
    }
  };

  const open = async (session: BankSession) => {
    setIsStarting(true);
    setMessage('');
    try {
      const loaded = await fetchBankQuestions(session.ids);
      // Questão corrigida no meio do caminho: a resposta dada valia para o texto antigo.
      const answers = Object.fromEntries(Object.entries(session.answers).filter(([id]) =>
        loaded.some((q) => q.id === id && q.version === session.versions[id])));
      const current = { ...session, ids: loaded.map((q) => q.id), versions: Object.fromEntries(loaded.map((q) => [q.id, q.version])), answers };
      persist(current);
      setActive({ session: current, questions: loaded, finished: false });
      window.scrollTo({ top: 0 });
    } catch (error) {
      console.error('Erro ao abrir as questões:', error);
      setMessage('Não foi possível abrir as questões. Confira a internet e tente de novo.');
    } finally {
      setIsStarting(false);
    }
  };

  const start = (mode: BankSession['mode'], title: string, picked: BankIndexEntry[]) => {
    if (saved && Object.keys(saved.answers).length > 0 && !confirm('Você tem um treino em andamento. Começar outro no lugar dele?')) return;
    void open({ mode, title, ids: picked.map((e) => e.id), versions: {}, answers: {}, startedAt: Date.now() });
  };

  const record = async (updates: Record<string, BankAnswerState>) => {
    setProgress((p) => ({ ...p, answers: { ...p.answers, ...updates } }));
    try {
      await saveBankAnswers(uid, updates);
    } catch (error) {
      console.error('Erro ao gravar o progresso:', error);
      setMessage('Sua resposta não foi gravada no servidor. Confira a internet.');
    }
  };

  const stateAfter = (q: BankQuestion, option: number, confidence: Confidence | null) =>
    nextAnswerState(currentAnswer(q, progress), q.version, option === q.answer, confidence);

  const handleAnswer = (question: BankQuestion, option: number, confidence: Confidence | null) => {
    if (!active) return;
    const session = { ...active.session, answers: { ...active.session.answers, [question.id]: option } };
    persist(session);
    setActive({ ...active, session });
    // No simulado dá para trocar de resposta até entregar: só grava no fim.
    if (session.mode === 'study') void record({ [question.id]: stateAfter(question, option, confidence) });
  };

  const handleFinish = () => {
    if (!active) return;
    const { session, questions } = active;
    const answered = questions.filter((q) => session.answers[q.id] !== undefined);
    persist(null);
    if (answered.length === 0) {
      setActive(null);
      return;
    }
    setActive({ ...active, finished: true });
    window.scrollTo({ top: 0 });
    if (session.mode === 'exam') void record(Object.fromEntries(answered.map((q) => [q.id, stateAfter(q, session.answers[q.id], null)])));

    const counted = session.mode === 'exam' ? questions : answered;
    // Um resultado por sessão (D11), e não um por questão.
    saveQuizResult({
      userId: uid, userEmail: currentUser?.email ?? null, type: 'banco', quizTitle: `Banco VIP: ${session.title}`,
      score: counted.filter((q) => session.answers[q.id] === q.answer).length, total: counted.length,
      date: new Date().toLocaleString(), timeSpent: Math.round((Date.now() - session.startedAt) / 1000),
      details: answered.map((q) => ({ questionId: q.id, isCorrect: session.answers[q.id] === q.answer, theme: q.theme, areaId: q.areaId, subareaId: q.subareaId })),
    }).catch((error) => console.error('Erro ao gravar o resultado:', error));
  };

  const handleToggleMark = (id: string) => {
    const mark = !progress.marked[id];
    const marked = { ...progress.marked };
    if (mark) marked[id] = true;
    else delete marked[id];
    setProgress({ ...progress, marked });
    setBankMark(uid, id, mark).catch((error) => console.error('Erro ao marcar a questão:', error));
  };

  const handleReset = async () => {
    try {
      await resetBankProgress(uid);
      setProgress(emptyBankProgress());
      setMessage('Seu progresso no banco foi zerado.');
    } catch (error) {
      console.error('Erro ao zerar o progresso:', error);
      setMessage('Não foi possível zerar agora. Tente de novo.');
    }
  };

  const summaryQuestions = active ? active.questions.filter((q) => active.session.mode === 'exam' || active.session.answers[q.id] !== undefined) : [];

  return (
    <div className="max-w-5xl w-full mx-auto px-4 py-8 pb-20">
      {message && <p role="status" className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm font-bold text-amber-800">{message}</p>}

      {active?.finished ? (
        <BankSummary
          session={active.session}
          questions={summaryQuestions}
          subareas={subareasConhecimento}
          onRetryWrong={() => {
            const wrong = summaryQuestions.filter((q) => active.session.answers[q.id] !== q.answer);
            void open({ mode: 'study', title: 'Refazer erradas', ids: wrong.map((q) => q.id), versions: {}, answers: {}, startedAt: Date.now() });
          }}
          onBack={() => setActive(null)}
        />
      ) : active ? (
        <BankPlayer
          key={active.session.startedAt}
          session={active.session}
          questions={active.questions}
          subareas={subareasConhecimento}
          marked={progress.marked}
          onAnswer={handleAnswer}
          onToggleMark={handleToggleMark}
          onFinish={handleFinish}
          onExit={() => setActive(null)}
        />
      ) : (
        <>
          <Link to="/vip" className="inline-flex items-center gap-1 text-sm font-bold text-[#003366] mb-5"><ArrowLeft size={16} /> LunaMed VIP</Link>
          <h1 className="text-3xl font-black text-[#003366] tracking-tight">Banco de questões</h1>
          <p className="mt-2 mb-6 text-sm text-gray-600 leading-relaxed">
            Questões originais no estilo do Enamed e da residência, revisadas uma a uma antes de publicar.
            {entries && entries.length > 0 && ` ${entries.length} ${entries.length === 1 ? 'questão disponível' : 'questões disponíveis'}.`}
          </p>

          {saved && entries && entries.length > 0 && (
            <div className="mb-6 bg-white border-2 border-[#D4A017] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <p className="flex-grow text-sm text-gray-700">
                <span className="font-black text-[#003366]">{saved.title} em andamento.</span> {Object.keys(saved.answers).length} de {saved.ids.length} respondidas.
              </p>
              <div className="flex gap-2">
                <button onClick={() => void open(saved)} disabled={isStarting} className="px-5 py-3 rounded-xl bg-[#003366] text-white text-sm font-bold disabled:opacity-50">Continuar</button>
                <button onClick={() => persist(null)} className="px-5 py-3 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-100">Descartar</button>
              </div>
            </div>
          )}

          {loadError ? (
            <div className="bg-white rounded-2xl border p-8 text-center">
              <p className="text-sm font-bold text-gray-700">Não foi possível abrir o banco agora.</p>
              <button onClick={() => void load()} className="mt-4 px-6 py-3 rounded-xl bg-[#003366] text-white text-sm font-bold">Tentar de novo</button>
            </div>
          ) : entries === null ? (
            <p className="py-16 text-center text-sm font-bold text-gray-500">Abrindo o banco...</p>
          ) : entries.length === 0 ? (
            <div className="bg-white rounded-[2rem] border p-10 text-center">
              <FileQuestion size={40} className="mx-auto text-[#D4A017]" />
              <p className="mt-4 text-lg font-black text-[#003366]">As primeiras questões estão em revisão.</p>
              <p className="mt-2 text-sm text-gray-600">Elas aparecem aqui assim que forem aprovadas.</p>
            </div>
          ) : (
            <BankSetup entries={entries} progress={progress} subareas={subareasConhecimento} isStarting={isStarting} onStart={start} onResetProgress={() => void handleReset()} />
          )}
        </>
      )}
    </div>
  );
};

const BankView: React.FC = () => <VipOnly message={VIP_MESSAGE}><Bank /></VipOnly>;

export default BankView;
