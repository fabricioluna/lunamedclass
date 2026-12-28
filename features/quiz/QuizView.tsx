import React, { useState, useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import InteractiveQuiz, { QuizProgressState } from '../../components/InteractiveQuiz';
import { Question, SimulationInfo, QuizDetail, AcademicUnit } from '../../types';
import { buildAttemptKey, fetchQuizAttempt, startQuizAttempt, recordQuizAnswer, clearQuizAttempt } from '../../services/quizProgressService';
import { isFeatureLocked } from '../../utils/featureLocks';
import { resolveResumeIndex, resolveQuizTitle } from '../../utils/quizAttempt';

// ============================================================================
// MICRO-COMPONENTES DE UI (CLEAN CODE)
// ============================================================================

const ScoreDashboard = ({ finalScore, total }: { finalScore: number, total: number }) => (
  <div className="bg-white p-12 md:p-16 rounded-[3rem] shadow-2xl text-center border border-gray-100">
    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-4xl mx-auto mb-6">🏆</div>
    <h3 className="text-3xl font-black text-[#003366] mb-8 uppercase tracking-tighter">Desempenho no Simulado</h3>
    <div className="text-8xl font-black text-[#D4A017] mb-4 tracking-tighter">
      {finalScore}<span className="text-2xl text-gray-300 font-bold ml-2">/ {total}</span>
    </div>
    <div className="w-full bg-gray-100 h-4 rounded-full max-w-sm mx-auto overflow-hidden shadow-inner mb-10">
      <div 
        className="bg-[#003366] h-full transition-all duration-1000" 
        style={{width: `${(finalScore / total) * 100}%`}}
      ></div>
    </div>
    <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
      Aproveitamento: {Math.round((finalScore / total) * 100)}%
    </p>
  </div>
);

interface PerformanceAdvice {
  strong: string;
  weak: string;
  isPerfect: boolean;
}

const StudyAdvicePanel = ({ advice, children }: { advice: PerformanceAdvice | null; children?: ReactNode }) => {
  if (!advice) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="bg-green-50 p-8 rounded-[2.5rem] border-2 border-green-100 flex flex-col h-full">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">🌟</span>
          <h4 className="text-xs font-black uppercase text-green-800 tracking-widest">Seu Ponto Forte</h4>
        </div>
        <p className="text-xl font-black text-green-900 mb-2">{advice.strong}</p>
        <p className="text-xs text-green-700 font-medium leading-relaxed">Parabéns! Você demonstrou domínio sólido neste eixo. Mantenha revisões periódicas para fixação.</p>
      </div>

      {!advice.isPerfect && <div className="bg-orange-50 p-8 rounded-[2.5rem] border-2 border-orange-100 flex flex-col h-full">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">📚</span>
          <h4 className="text-xs font-black uppercase text-orange-800 tracking-widest">Sugestão de Estudo</h4>
        </div>
        <p className="text-xl font-black text-orange-900 mb-2">{advice.weak}</p>
        <p className="text-xs text-orange-800 font-medium leading-relaxed">Foi o tema com menos acertos neste simulado.</p>
        {children}
      </div>}
    </div>
  );
};

const ThemeStatsList = ({ stats }: { stats: {theme: string, correct: number, total: number}[] }) => (
  <div className="bg-white p-10 rounded-[2.5rem] shadow-xl border border-gray-100">
    <h4 className="text-[10px] font-black uppercase text-gray-400 mb-8 tracking-[0.3em] text-center">Desempenho Detalhado por Eixo</h4>
    <div className="space-y-6">
      {stats.map(stat => {
        const perc = stat.correct / stat.total;
        return (
          <div key={stat.theme}>
            <div className="flex justify-between text-xs font-black uppercase text-[#003366] mb-2">
              <span>{stat.theme}</span>
              <span>{stat.correct} / {stat.total}</span>
            </div>
            <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-1000 ${perc >= 0.7 ? 'bg-green-500' : perc >= 0.4 ? 'bg-[#D4A017]' : 'bg-red-500'}`} 
                style={{width: `${perc * 100}%`}}
              ></div>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

interface QuizActionButtonsProps {
  onBack: () => void;
  onRetakeAll: () => void;
  onRetakeWrong: () => void;
  wrongCount: number;
}

const QuizActionButtons = ({ onBack, onRetakeAll, onRetakeWrong, wrongCount }: QuizActionButtonsProps) => (
  <div className="flex flex-col sm:flex-row gap-4 mt-8">
    <button onClick={onBack} className="flex-1 bg-white border-2 border-gray-100 text-gray-400 py-5 rounded-2xl font-black uppercase text-[10px] sm:text-xs tracking-widest hover:border-[#003366] hover:text-[#003366] transition-all">
      Voltar ao Menu
    </button>
    <button onClick={onRetakeAll} className="flex-1 bg-[#003366] text-white py-5 rounded-2xl font-black uppercase text-[10px] sm:text-xs tracking-widest hover:bg-[#D4A017] transition-all shadow-xl">
      🔄 Refazer Completo
    </button>
    <button onClick={onRetakeWrong} disabled={wrongCount === 0} className="flex-1 bg-[#D4A017] text-[#003366] py-5 rounded-2xl font-black uppercase text-[10px] sm:text-xs tracking-widest hover:scale-105 transition-all shadow-xl disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed">
      🎯 Refazer Erradas
    </button>
  </div>
);

// ============================================================================
// O ORQUESTRADOR PRINCIPAL (MAESTRO)
// ============================================================================
interface QuizViewProps {
  questions: Question[];
  discipline: SimulationInfo;
  // Opcional: o fluxo de Simulador por Área (AreaExecFlow) reaproveita QuizView sem conceito de
  // unidade N1/N2 e sem retomada remota (userId também fica de fora ali) — fora do escopo da v1
  // de retomada entre dispositivos, ver PLANO-REESTRUTURACAO.md Etapa 6.
  unit?: AcademicUnit;
  userId?: string;
  onBack: () => void;
  onSaveResult: (score: number, total: number, quizTitle?: string, type?: 'teorico' | 'laboratorio' | 'osce', timeSpent?: number, details?: QuizDetail[]) => void;
}

const QuizView: React.FC<QuizViewProps> = ({ questions, discipline, unit = 'N1', userId, onBack, onSaveResult }) => {
  // Chaves do localStorage — baseadas em discipline.id (não .title, que descasava da chave que
  // QuizSetupView/QuizExecFlow já usam, deixando o "Simulado em Andamento" morto).
  const storageKey = `quiz_progress_${discipline.id}_${unit}`;
  const questionsKey = `quiz_questions_${discipline.id}_${unit}`;
  const attemptKey = buildAttemptKey(discipline.id, unit);

  const [activeQuestions, setActiveQuestions] = useState<Question[]>(questions);
  const [quizKey, setQuizKey] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});

  const [isFinished, setIsFinished] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [themeStats, setThemeStats] = useState<{theme: string, correct: number, total: number}[]>([]);

  // FIX BUG-UI-004: Validação de Cache Rígida (fallback quando não há usuário logado ou a
  // tentativa remota não bate com o simulado atual).
  const [savedState, setSavedState] = useState<QuizProgressState | null>(() => {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      const currentSignature = questions.map(q => q.id).join(',');

      // Se a assinatura for diferente (ou seja, é um simulado diferente!), DESTRÓI o cache.
      if (parsed.quizSignature && parsed.quizSignature !== currentSignature) {
        localStorage.removeItem(storageKey);
        return null;
      }

      // Proteção extra para caches antigos (legados)
      if (!parsed.quizSignature && parsed.currentIndex >= questions.length) {
        localStorage.removeItem(storageKey);
        return null;
      }

      return parsed;
    } catch(e) {
      return null;
    }
  });

  // TENTATIVA REMOTA (Firestore) — retomar entre dispositivos. Tem prioridade sobre o
  // localStorage quando as duas existirem, por ser a fonte cross-device. Enquanto carrega, o
  // <InteractiveQuiz> não é montado ainda: seu estado inicial só é lido uma vez, no mount.
  const [isAttemptLoaded, setIsAttemptLoaded] = useState(!userId);

  useEffect(() => {
    if (!userId) {
      setIsAttemptLoaded(true);
      return;
    }
    let cancelled = false;
    setIsAttemptLoaded(false);
    fetchQuizAttempt(userId, attemptKey)
      .then((attempt) => {
        if (cancelled || !attempt) return;
        const currentSignature = questions.map(q => q.id).join(',');
        const attemptSignature = attempt.questionIds.join(',');
        if (attemptSignature !== currentSignature) return;

        const score = questions.filter(q => attempt.answers[q.id] === q.answer).length;
        setSavedState({
          currentIndex: resolveResumeIndex(attempt.questionIds, attempt.answers),
          answers: attempt.answers,
          score,
          draftAnswers: {},
          eliminatedOptions: {},
          quizSignature: currentSignature,
        });
      })
      .catch((err) => console.error('Erro ao carregar simulado em andamento:', err))
      .finally(() => { if (!cancelled) setIsAttemptLoaded(true); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, attemptKey]);

  // IDENTIFICADORES ANALÍTICOS
  const [sessionId] = useState(() => `sess_${Date.now()}_${Math.random().toString(36).substring(2,9)}`);
  const lastQuestionTimeRef = useRef(Date.now());

  useEffect(() => {
    setActiveQuestions(questions);
  }, [questions]);

  // GRAVAÇÃO PARCIAL (GOTA A GOTA COM ANALYTICS + TENTATIVA REMOTA)
  const handlePartialAnswer = (questionId: string, optionIndex: number, isCorrect: boolean, theme: string) => {
    const now = Date.now();
    let timeSpentSecs = Math.floor((now - lastQuestionTimeRef.current) / 1000);

    // Teto de segurança para tempo ocioso
    if (timeSpentSecs > 600) timeSpentSecs = 180;
    lastQuestionTimeRef.current = now;

    const quizName = resolveQuizTitle(activeQuestions);
    const question = activeQuestions.find(q => q.id === questionId);

    onSaveResult(
      isCorrect ? 1 : 0,
      1,
      quizName,
      'teorico',
      timeSpentSecs,
      [{
        questionId, isCorrect, theme, sessionId,
        ...(question?.areaConhecimentoId ? { areaId: question.areaConhecimentoId } : {}),
        ...(question?.subareaConhecimentoId ? { subareaId: question.subareaConhecimentoId } : {}),
      }]
    );

    if (userId) {
      recordQuizAnswer(userId, attemptKey, discipline.id, questionId, isCorrect, optionIndex)
        .catch(err => console.error('Erro ao salvar progresso do simulado:', err));
    }
  };

  const handleFinish = (score: number, answers: Record<string, number>) => {
    setFinalScore(score);
    setUserAnswers(answers);
    
    const themes = Array.from(new Set(activeQuestions.map(q => q.theme)));
    const stats = themes.map(theme => {
      const themeQs = activeQuestions.filter(q => q.theme === theme);
      const themeCorrect = themeQs.filter(q => answers[q.id] === q.answer).length;
      return { theme, correct: themeCorrect, total: themeQs.length };
    });
    
    setThemeStats(stats);
    setIsFinished(true);

    localStorage.removeItem(storageKey);
    localStorage.removeItem(questionsKey);
    if (userId) {
      clearQuizAttempt(userId, attemptKey).catch(err => console.error('Erro ao limpar tentativa do simulado:', err));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetakeAll = () => {
    localStorage.setItem(questionsKey, JSON.stringify(questions));
    setSavedState(null);
    localStorage.removeItem(storageKey);
    if (userId) {
      startQuizAttempt(userId, attemptKey, {
        disciplineId: discipline.id,
        unit,
        quizTitle: resolveQuizTitle(questions),
        questionIds: questions.map(q => q.id),
        startedAt: Date.now(),
      }).catch(err => console.error('Erro ao reiniciar tentativa do simulado:', err));
    }

    setActiveQuestions(questions);
    setQuizKey(k => k + 1);
    setIsFinished(false);
    setFinalScore(0);
    lastQuestionTimeRef.current = Date.now();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetakeWrong = () => {
    const wrongQ = activeQuestions.filter(q => userAnswers[q.id] !== q.answer);
    if (wrongQ.length === 0) return;

    localStorage.setItem(questionsKey, JSON.stringify(wrongQ));
    setSavedState(null);
    localStorage.removeItem(storageKey);
    if (userId) {
      startQuizAttempt(userId, attemptKey, {
        disciplineId: discipline.id,
        unit,
        quizTitle: resolveQuizTitle(wrongQ),
        questionIds: wrongQ.map(q => q.id),
        startedAt: Date.now(),
      }).catch(err => console.error('Erro ao reiniciar tentativa do simulado:', err));
    }

    setActiveQuestions(wrongQ);
    setQuizKey(k => k + 1);
    setIsFinished(false);
    setFinalScore(0);
    lastQuestionTimeRef.current = Date.now();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getPerformanceAdvice = () => {
    if (themeStats.length === 0) return null;
    const sorted = [...themeStats].sort((a, b) => (b.correct / b.total) - (a.correct / a.total));
    return {
      strong: sorted[0].theme,
      weak: sorted[sorted.length - 1].theme,
      isPerfect: finalScore === activeQuestions.length,
    };
  };

  const advice = isFinished ? getPerformanceAdvice() : null;
  const wrongCount = activeQuestions.filter(q => userAnswers[q.id] !== q.answer).length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 relative">
      <div className="mb-8 flex justify-between items-center">
        <button onClick={onBack} className="text-[#003366] font-bold hover:text-[#D4A017] transition-colors">← Voltar</button>
        <div className="text-right">
          <h2 className="text-xl font-black text-[#003366] uppercase">{discipline.title}</h2>
          <p className="text-[8px] text-gray-400 uppercase font-black">{activeQuestions.length} Questões</p>
        </div>
      </div>

      {!isFinished ? (
        isAttemptLoaded ? (
          <InteractiveQuiz
            key={quizKey}
            questions={activeQuestions}
            onFinish={(score, ans) => handleFinish(score, ans)}
            onAnswerQuestion={handlePartialAnswer}
            storageKey={storageKey}
            resumeState={savedState}
          />
        ) : (
          <div className="py-32 flex flex-col items-center justify-center">
            <div className="w-10 h-10 border-4 border-[#003366]/20 border-t-[#D4A017] rounded-full animate-spin mb-4"></div>
            <h3 className="text-[#003366] font-black uppercase tracking-widest text-xs">Verificando Simulado em Andamento...</h3>
          </div>
        )
      ) : (
        <div className="space-y-8 animate-in zoom-in duration-500 pb-20">
          <ScoreDashboard finalScore={finalScore} total={activeQuestions.length} />
          <StudyAdvicePanel advice={advice}>
            {advice && discipline.periodId && (
              <div className="mt-4 flex flex-wrap gap-2">
                {!isFeatureLocked(discipline.lockedFeatures ?? [], 'materials', unit) && (
                  <Link to={`/disciplina/${discipline.id}/materiais?unit=${unit}`} className="px-4 py-3 rounded-xl bg-white border border-orange-200 text-xs font-bold text-orange-900 hover:border-orange-400">Ver materiais da disciplina</Link>
                )}
                {discipline.category === 'HABMED' && !isFeatureLocked(discipline.lockedFeatures ?? [], 'lab_osce', unit) && (
                  <Link to={`/disciplina/${discipline.id}/osce?unit=${unit}&tema=${encodeURIComponent(advice.weak)}`} className="px-4 py-3 rounded-xl bg-white border border-orange-200 text-xs font-bold text-orange-900 hover:border-orange-400">Treinar no OSCE</Link>
                )}
              </div>
            )}
          </StudyAdvicePanel>
          <ThemeStatsList stats={themeStats} />
          <QuizActionButtons 
            onBack={onBack} 
            onRetakeAll={handleRetakeAll} 
            onRetakeWrong={handleRetakeWrong} 
            wrongCount={wrongCount} 
          />
        </div>
      )}
    </div>
  );
};

export default QuizView;