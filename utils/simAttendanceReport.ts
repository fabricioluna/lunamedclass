import { findAiModel, formatBrl, type AiModelsConfig } from './aiModels';
import type { FreeSession } from './freeSim';
import type { SimCaseInfo } from './simComparison';
import { examImageForEvent, isInterpretationEvent, type SimCaseImages } from './simImages';
import { isHelpEvent } from './freeSim';

// Relatório de UM atendimento do Plantão Virtual, para baixar em PDF com a logo (pedido do usuário em
// 2026-12-15). Aqui fica só a montagem do conteúdo, que é testável; o desenho do PDF está em simPdf.ts.

export type ReportSpeaker = 'aluno' | 'paciente' | 'preceptor' | 'resultado' | 'ajuda';

export interface ReportLine {
  speaker: ReportSpeaker;
  who: string;
  text: string;
  image?: string; // caminho público da imagem do exame (ECG), desenhada abaixo da linha
}

export interface AttendanceReport {
  title: string;
  setting: string;
  patientName: string;
  portrait?: string;
  dateLabel: string;
  facts: { label: string; value: string }[];
  lines: ReportLine[];
  feedback: string;
  feedbackBlocks: { text: string; heading: boolean }[];
  adminNote: string;
}

// O PDF usa as fontes padrão (só Latin-1): troca o que elas não desenham e tira a marcação de Markdown.
export const pdfSafeText = (text: string): string =>
  text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|\s)\*(\S.*?)\*(?=\s|$|[.,;:!?])/g, '$1$2')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[→⇒]/g, '->')
    .replace(/[‐-‒]/g, '-')
    .replace(/[^\n -ÿ–—‘’“”•…]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

// Títulos do feedback (linha com "#" ou toda em negrito) saem em negrito no PDF; o resto, em parágrafos.
export const feedbackBlocks = (feedback: string): { text: string; heading: boolean }[] =>
  feedback
    .split('\n')
    .map((line) => ({ raw: line.trim(), heading: /^#{1,6}\s/.test(line.trim()) || /^\*\*[^*]+\*\*:?$/.test(line.trim()) }))
    .filter((b) => b.raw.length > 0)
    .map((b) => ({ text: pdfSafeText(b.raw), heading: b.heading }))
    .filter((b) => b.text.length > 0);

const resultText = (event: string, image: string | undefined) =>
  image ? `${event.split(':')[0]}: traçado abaixo.` : event;

export const buildAttendanceReport = (
  info: SimCaseInfo,
  session: FreeSession,
  models: AiModelsConfig,
  costUsd: number,
  images: SimCaseImages | undefined,
  startedAt: string,
  now: Date = new Date(),
): AttendanceReport => {
  const lines: ReportLine[] = [];
  const pushEvent = (event: string) => {
    if (isHelpEvent(event) || isInterpretationEvent(event)) {
      lines.push({ speaker: 'ajuda', who: 'Preceptor (a pedido)', text: pdfSafeText(event.slice(event.indexOf(':') + 2)) });
      return;
    }
    const image = examImageForEvent(event, images);
    lines.push({ speaker: 'resultado', who: 'Resultado', text: pdfSafeText(resultText(event, image)), image });
  };

  session.turns.forEach((t) => {
    t.event?.split(' | ').forEach(pushEvent);
    lines.push({ speaker: 'aluno', who: 'Você', text: pdfSafeText(t.student) });
    if (t.intervention) lines.push({ speaker: 'preceptor', who: 'Preceptor', text: pdfSafeText(t.intervention) });
    if (!t.patientHidden) lines.push({ speaker: 'paciente', who: info.patientName, text: pdfSafeText(t.patient) });
  });
  session.pendingEvents.forEach(pushEvent);

  const started = new Date(startedAt);
  const helps = lines.filter((l) => l.speaker === 'ajuda').length;
  const interventions = session.turns.filter((t) => t.intervention).length;
  const label = (id: string) => findAiModel(id)?.label ?? id;

  return {
    title: pdfSafeText(info.title.split(':')[0]),
    setting: pdfSafeText(info.setting),
    patientName: info.patientName,
    portrait: images?.portraits.neutro,
    dateLabel: (Number.isNaN(started.getTime()) ? now : started).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' }),
    facts: [
      { label: 'Paciente', value: info.patientName },
      { label: 'Falas', value: String(session.turns.length) },
      { label: 'Intervenções', value: String(interventions) },
      { label: 'Ajudas', value: String(helps) },
    ],
    lines,
    feedback: session.feedback ? pdfSafeText(session.feedback) : '',
    feedbackBlocks: feedbackBlocks(session.feedback),
    adminNote: pdfSafeText(
      `Teste do administrador. Modelos: paciente ${label(models.patient)}, preceptor ${label(models.preceptor)}, feedback ${label(models.feedback)}. Custo estimado ${formatBrl(costUsd)}.`
    ),
  };
};
