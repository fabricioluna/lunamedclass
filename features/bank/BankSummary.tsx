import React from 'react';
import { BankQuestion, SubareaConhecimento } from '../../types';
import { performanceByArea } from '../../utils/areaPerformance';
import type { BankSession } from '../../utils/questionBank';
import AreaPerformanceList from '../../components/AreaPerformanceList';
import BankAnswerReview from './BankAnswerReview';

interface BankSummaryProps {
  session: BankSession;
  questions: BankQuestion[]; // as que contam: todas no simulado, só as respondidas no treino
  subareas: SubareaConhecimento[];
  onRetryWrong: () => void;
  onBack: () => void;
}

const BankSummary: React.FC<BankSummaryProps> = ({ session, questions, subareas, onRetryWrong, onBack }) => {
  const isCorrect = (q: BankQuestion) => session.answers[q.id] === q.answer;
  const correct = questions.filter(isCorrect).length;
  const rows = performanceByArea(
    questions.map((q) => ({ areaId: q.areaId, subareaId: q.subareaId, correct: isCorrect(q) ? 1 : 0, total: 1 })), subareas);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="bg-white rounded-[2rem] border border-gray-200 p-8 text-center">
        <h2 className="text-xl font-black text-[#003366]">{session.title}: resultado</h2>
        <p className="mt-4 text-6xl font-black text-[#003366]">{correct}<span className="text-2xl text-gray-400"> de {questions.length}</span></p>
        <p className="mt-2 text-sm font-bold text-gray-600">{Math.round((correct / questions.length) * 100)}% de acertos</p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          {correct < questions.length && (
            <button onClick={onRetryWrong} className="px-6 py-4 rounded-xl bg-[#D4A017] text-[#003366] text-sm font-black hover:bg-[#003366] hover:text-white transition-colors">Refazer as que errei</button>
          )}
          <button onClick={onBack} className="px-6 py-4 rounded-xl bg-[#003366] text-white text-sm font-black hover:bg-[#D4A017] hover:text-[#003366] transition-colors">Novo treino</button>
        </div>
      </section>

      <section className="bg-white rounded-[2rem] border border-gray-200 p-6 md:p-8">
        <h3 className="text-lg font-black text-[#003366]">Por área</h3>
        <AreaPerformanceList rows={rows} />
      </section>

      <section className="bg-white rounded-[2rem] border border-gray-200 p-6 md:p-8">
        <h3 className="text-lg font-black text-[#003366] mb-2">Correção</h3>
        {questions.map((q, i) => (
          <details key={q.id} className="border-t border-gray-100 py-4">
            <summary className="cursor-pointer text-sm text-gray-700 leading-snug">
              <span className={`font-black ${isCorrect(q) ? 'text-green-700' : 'text-red-600'}`}>
                {i + 1}. {isCorrect(q) ? 'Certa' : session.answers[q.id] === undefined ? 'Em branco' : 'Errada'}
              </span>{' '}
              {q.q.length > 110 ? `${q.q.slice(0, 110)}...` : q.q}
            </summary>
            <div className="mt-4">
              {q.image && <img src={q.image} alt="Imagem da questão" className="mb-4 max-h-80 w-full object-contain rounded-xl bg-gray-50" />}
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line mb-4">{q.q}</p>
              <BankAnswerReview question={q} chosen={session.answers[q.id]} />
            </div>
          </details>
        ))}
      </section>
    </div>
  );
};

export default BankSummary;
