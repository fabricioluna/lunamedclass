import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Clock } from 'lucide-react';
import { BankQuestion, SubareaConhecimento } from '../../types';
import { SECONDS_PER_QUESTION, type BankSession, type Confidence } from '../../utils/questionBank';
import { formatClock } from '../../utils/formatters';
import BankAnswerReview from './BankAnswerReview';

interface BankPlayerProps {
  session: BankSession;
  questions: BankQuestion[];
  subareas: SubareaConhecimento[];
  marked: Record<string, true>;
  onAnswer: (question: BankQuestion, option: number, confidence: Confidence | null) => void;
  onToggleMark: (id: string) => void;
  onFinish: () => void;
  onExit: () => void;
}

const CONFIDENCE_BUTTONS: { id: Confidence; label: string }[] = [
  { id: 'sure', label: 'Tenho certeza' },
  { id: 'doubt', label: 'Estou em dúvida' },
  { id: 'guess', label: 'Chutei' },
];

const ExamClock: React.FC<{ startedAt: number; total: number }> = ({ startedAt, total }) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const reference = total * SECONDS_PER_QUESTION;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${elapsed > reference ? 'text-red-600' : 'text-gray-600'}`}>
      <Clock size={15} /> {formatClock(elapsed)} <span className="font-medium text-gray-500">de {formatClock(reference)}</span>
    </span>
  );
};

const BankPlayer: React.FC<BankPlayerProps> = ({ session, questions, subareas, marked, onAnswer, onToggleMark, onFinish, onExit }) => {
  const isExam = session.mode === 'exam';
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => session.answers[q.id] === undefined)));
  const [draft, setDraft] = useState<number | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const question = questions[index];
  const chosen = session.answers[question.id];
  const showReview = !isExam && chosen !== undefined;
  const answeredCount = questions.filter((q) => session.answers[q.id] !== undefined).length;
  const isLast = index === questions.length - 1;
  const selected = isExam ? chosen : draft;

  const goTo = (next: number) => {
    setIndex(next);
    setDraft(null);
    setConfirmEnd(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelect = (option: number) => {
    if (isExam) onAnswer(question, option, null);
    else setDraft(option);
  };

  const handleEnd = () => {
    if (answeredCount < questions.length && !confirmEnd) setConfirmEnd(true);
    else onFinish();
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-3">
        <button onClick={onExit} className="inline-flex items-center gap-1 text-sm font-bold text-[#003366] hover:text-[#8a6500]"><ArrowLeft size={16} /> Sair e continuar depois</button>
        {isExam && <ExamClock startedAt={session.startedAt} total={questions.length} />}
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden" role="progressbar" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={questions.length} aria-label="Questões respondidas">
        <div className="h-full bg-[#003366] transition-all" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
      </div>

      <article className="mt-5 bg-white rounded-[2rem] border border-gray-200 p-5 md:p-8">
        <div className="flex items-start justify-between gap-4 mb-4">
          <p className="text-sm text-gray-500">
            <span className="font-black text-[#003366]">Questão {index + 1} de {questions.length}</span>
            {!isExam && <span className="block sm:inline sm:ml-2">{subareas.find((s) => s.id === question.subareaId)?.label}</span>}
          </p>
          <button
            onClick={() => onToggleMark(question.id)}
            aria-pressed={marked[question.id] === true}
            className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-bold ${marked[question.id] ? 'text-[#8a6500]' : 'text-gray-500 hover:text-[#003366]'}`}
          >
            <Bookmark size={16} fill={marked[question.id] ? 'currentColor' : 'none'} /> {marked[question.id] ? 'Marcada' : 'Marcar'}
          </button>
        </div>

        {question.image && <img src={question.image} alt="Imagem da questão" className="mb-5 max-h-96 w-full object-contain rounded-xl bg-gray-50" />}
        <p className="text-base md:text-lg text-gray-900 leading-relaxed whitespace-pre-line mb-6">{question.q}</p>

        {showReview ? (
          <>
            <p role="status" className={`mb-5 text-lg font-black ${chosen === question.answer ? 'text-green-700' : 'text-red-600'}`}>
              {chosen === question.answer ? 'Você acertou.' : 'Você errou.'}
            </p>
            <BankAnswerReview question={question} chosen={chosen} />
          </>
        ) : (
          <>
            <div role="radiogroup" aria-label="Alternativas" className="space-y-3">
              {question.options.map((option, i) => (
                <button
                  key={i}
                  role="radio"
                  aria-checked={selected === i}
                  onClick={() => handleSelect(i)}
                  className={`w-full flex items-start gap-3 text-left p-4 rounded-xl border-2 transition-colors ${selected === i ? 'border-[#003366] bg-blue-50' : 'border-gray-200 hover:border-[#D4A017]'}`}
                >
                  <span className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black ${selected === i ? 'bg-[#003366] text-white' : 'bg-gray-100 text-gray-600'}`}>{String.fromCharCode(65 + i)}</span>
                  <span className="text-sm md:text-base text-gray-800 leading-snug pt-0.5">{option}</span>
                </button>
              ))}
            </div>
            {!isExam && draft !== null && (
              <div className="mt-6">
                <p className="text-sm font-bold text-gray-700 mb-2">Confirme dizendo como você respondeu:</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {CONFIDENCE_BUTTONS.map((c) => (
                    <button key={c.id} onClick={() => onAnswer(question, draft, c.id)} className="py-3 px-4 rounded-xl bg-[#003366] text-white text-sm font-bold hover:bg-[#D4A017] hover:text-[#003366] transition-colors">
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </article>

      <div className="mt-5 flex gap-3">
        <button onClick={() => goTo(index - 1)} disabled={index === 0} className="flex-1 inline-flex items-center justify-center gap-2 py-4 rounded-xl border-2 border-[#003366] text-[#003366] bg-white text-sm font-bold disabled:opacity-30">
          <ArrowLeft size={16} /> Anterior
        </button>
        {!isLast && (
          <button onClick={() => goTo(index + 1)} className="flex-1 inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-[#003366] text-white text-sm font-bold hover:bg-[#D4A017] hover:text-[#003366] transition-colors">
            {chosen === undefined ? 'Pular' : 'Próxima'} <ArrowRight size={16} />
          </button>
        )}
        {(isLast || (isExam && answeredCount === questions.length)) && (
          <button onClick={handleEnd} className="flex-1 py-4 rounded-xl bg-[#D4A017] text-[#003366] text-sm font-black hover:bg-[#003366] hover:text-white transition-colors">
            {confirmEnd ? 'Terminar mesmo assim' : isExam ? 'Entregar simulado' : 'Terminar treino'}
          </button>
        )}
      </div>
      {confirmEnd && (
        <p role="alert" className="mt-3 text-sm font-bold text-amber-700 text-center">
          Faltam {questions.length - answeredCount} questões.{isExam && ' Elas contam como erradas.'}
        </p>
      )}

      {isExam && (
        <nav aria-label="Mapa de questões" className="mt-6 flex flex-wrap gap-2 justify-center">
          {questions.map((q, i) => (
            <button
              key={q.id}
              onClick={() => goTo(i)}
              aria-label={`Questão ${i + 1}, ${session.answers[q.id] === undefined ? 'em branco' : 'respondida'}`}
              className={`w-9 h-9 rounded-lg text-xs font-bold ${i === index ? 'ring-2 ring-[#D4A017] ring-offset-2' : ''} ${session.answers[q.id] === undefined ? 'bg-white border border-gray-300 text-gray-600' : 'bg-[#003366] text-white'}`}
            >
              {i + 1}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};

export default BankPlayer;
