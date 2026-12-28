import React from 'react';
import { BankQuestion } from '../../types';
import ReportButton from '../../components/ReportButton';

interface BankAnswerReviewProps {
  question: BankQuestion;
  chosen: number | undefined; // undefined = deixou em branco no simulado
}

// Correção de uma questão: alternativas com o porquê de cada erro, explicação e referências.
const BankAnswerReview: React.FC<BankAnswerReviewProps> = ({ question, chosen }) => (
  <div className="space-y-5">
    <ul className="space-y-3">
      {question.options.map((option, i) => {
        const isAnswer = i === question.answer;
        const isWrongChoice = i === chosen && !isAnswer;
        return (
          <li key={i} className={`rounded-xl border-2 p-4 ${isAnswer ? 'border-green-500 bg-green-50' : isWrongChoice ? 'border-red-400 bg-red-50' : 'border-gray-100'}`}>
            <p className="text-sm font-bold text-gray-800">
              {String.fromCharCode(65 + i)}. {option}
              {isAnswer && <span className="ml-2 text-xs text-green-700">Correta</span>}
              {isWrongChoice && <span className="ml-2 text-xs text-red-600">Sua resposta</span>}
            </p>
            {question.optionNotes[i] && <p className="mt-1 text-sm text-gray-600 leading-relaxed">{question.optionNotes[i]}</p>}
          </li>
        );
      })}
    </ul>

    <div className="bg-blue-50 rounded-2xl p-5">
      <h4 className="text-sm font-black text-[#003366]">Por que a resposta é {String.fromCharCode(65 + question.answer)}</h4>
      <p className="mt-2 text-sm text-gray-700 leading-relaxed whitespace-pre-line">{question.explanation}</p>
    </div>

    <div className="text-xs text-gray-500 leading-relaxed">
      <p className="font-bold text-gray-600">Referências</p>
      <ul className="mt-1 space-y-1">
        {question.references.map((r, i) => (
          <li key={i}>
            {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#003366]">{r.text}</a> : r.text}
            {r.year !== null && `, ${r.year}`}
          </li>
        ))}
      </ul>
      {question.reviewedAt && (
        <p className="mt-2">
          Revisada em {new Date(question.reviewedAt).toLocaleDateString('pt-BR')}.
          {question.aiAssisted && ' Rascunho feito com ajuda de IA e revisado pela equipe do LunaMed.'}
        </p>
      )}
    </div>

    <ReportButton key={question.id} source="bank" itemId={question.id} itemText={question.q} />
  </div>
);

export default BankAnswerReview;
