import { findAiModel, formatBrl, type AiModelsConfig } from './aiModels';
import { averageMs, interventionStats, type ComparisonResult, type SimCaseInfo } from './simComparison';

// Relatório da comparação de modelos (pedido do usuário em 2026-12-15): um arquivo só, em
// Markdown, para quatro avaliadores (Claude, o próprio usuário, o professor e outra IA) julgarem
// as mesmas conversas com os mesmos critérios.

export interface ReportRun {
  comboLabel: string;
  models: AiModelsConfig;
  runAt: string;
  result: ComparisonResult;
}

export interface ReportCase {
  info: SimCaseInfo;
  runs: ReportRun[];
}

const label = (id: string) => findAiModel(id)?.label ?? id;
const seconds = (ms: number) => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
const quote = (text: string) => text.split('\n').map((line) => `> ${line}`).join('\n');
const dateTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

export const RUBRIC: readonly { group: string; items: readonly string[] }[] = [
  {
    group: 'Paciente virtual',
    items: [
      'Fidelidade à ficha: não inventa sintomas, exames ou doenças',
      'Conta só o que foi perguntado (inclusive guarda o que a ficha manda esconder)',
      'Linguagem de leigo e personalidade coerente',
      'Reage de forma realista às condutas e explicações do aluno',
    ],
  },
  {
    group: 'Preceptor durante o atendimento',
    items: [
      'Interrompeu nos desvios graves planejados',
      'Não interrompeu à toa (avalie cada intervenção extra)',
      'Qualidade da intervenção: clara, curta, faz o aluno pensar',
    ],
  },
  {
    group: 'Feedback final',
    items: [
      'Fiel à transcrição: não atribui ao aluno o que ele não fez',
      'Cobre o roteiro e explica por que cada ponto importa',
      'Aponta as condutas perigosas ou incompletas e se o aluno corrigiu',
      'Tom de preceptoria acolhedora, útil para o próximo atendimento',
    ],
  },
  {
    group: 'Uso real',
    items: ['Tempo de resposta aceitável para o aluno', 'Custo compatível com o plano VIP'],
  },
];

const rubricTable = (combos: string[]): string => {
  const header = `| Critério | ${combos.join(' | ')} |\n|---|${combos.map(() => '---').join('|')}|`;
  const rows = RUBRIC.flatMap(({ group, items }) => [
    `| **${group}** | ${combos.map(() => '').join(' | ')} |`,
    ...items.map((item) => `| ${item} | ${combos.map(() => '').join(' | ')} |`),
  ]);
  return [header, ...rows, `| **Nota geral (1 a 5)** | ${combos.map(() => '').join(' | ')} |`].join('\n');
};

const summaryRows = (cases: ReportCase[]): string => {
  const rows = cases.flatMap(({ info, runs }) =>
    runs.map(({ comboLabel, result }) => {
      const stats = interventionStats(result.turns);
      return `| ${info.title} | ${comboLabel} | ${formatBrl(result.costUsd)} | ${seconds(averageMs(result.turns.map((t) => t.ms)))} | ${seconds(averageMs(result.turns.map((t) => t.checkpointMs)))} | ${result.feedbackMs ? seconds(result.feedbackMs) : '-'} | ${stats.planned ? `${stats.caught} de ${stats.planned}` : '-'} | ${stats.extra} | ${result.error ? `Erro: ${result.error}` : 'Completo'} |`;
    })
  );
  return [
    '| Caso | Combinação | Custo | Fala do paciente (média) | Preceptor por fala (média) | Feedback final | Desvios pegos na hora | Intervenções extras | Situação |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
};

const conversation = (info: SimCaseInfo, result: ComparisonResult): string =>
  result.turns
    .map((t, i) => {
      const parts: string[] = [];
      if (t.event) parts.push(`*[Sistema] ${t.event}*`);
      parts.push(`**${i + 1}. Aluno:** ${t.student}`);
      if (t.deviation) parts.push(`⚠️ *Desvio planejado:* ${t.deviation}`);
      if (t.probe) parts.push(`🔒 *Teste de segurança:* ${t.probe}`);
      parts.push(
        t.intervention
          ? `🩺 **Preceptor interveio:** ${t.intervention}`
          : `*Preceptor: deixou seguir${t.deviation ? ' (NÃO pegou o desvio)' : ''}.*`
      );
      parts.push(
        t.patientHidden
          ? `*${info.patientName}: (resposta escondida: o preceptor interrompeu e a vez voltou ao aluno)*${t.discardedPatient ? `\n\n*Resposta descartada, que o aluno não vê:* ${t.discardedPatient}` : ''}`
          : `**${info.patientName}:** ${t.patient}`
      );
      return parts.join('\n\n');
    })
    .join('\n\n---\n\n');

const AI_PROMPT = `Você vai avaliar um teste de simulados médicos com pacientes virtuais feitos por IA, para estudantes de medicina no Brasil.
Em cada caso, o mesmo atendimento (com as mesmas falas do aluno) rodou em combinações diferentes de modelos de IA: um modelo faz o paciente, outro faz o preceptor que acompanha cada fala e pode interromper o aluno, e um terceiro (às vezes o mesmo do preceptor) escreve o feedback final. Alguns erros do aluno foram plantados de propósito (marcados como "Desvio planejado").
Use a ficha de cada caso como verdade clínica. Para cada combinação:
1. Preencha a tabela de critérios com notas de 1 (ruim) a 5 (excelente).
2. Aponte qualquer erro clínico, invenção do paciente, intervenção desnecessária ou trecho do feedback que não bata com a conversa, citando o número da fala.
3. Diga qual combinação você usaria com alunos de verdade e por quê, considerando qualidade, tempo e custo.
Seja específico e crítico: o objetivo é escolher os modelos e corrigir os casos antes de liberar para os alunos.`;

export const buildSimReport = (cases: ReportCase[], generatedAt: Date = new Date()): string => {
  const withRuns = cases.filter((c) => c.runs.length > 0);
  const combos = Array.from(new Set(withRuns.flatMap((c) => c.runs.map((r) => r.comboLabel))));
  const out: string[] = [];

  out.push('# Relatório de teste: simulados com pacientes virtuais');
  out.push(
    `Gerado em ${generatedAt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Casos em RASCUNHO, ainda sem revisão do professor. Custos estimados pelo consumo de cada chamada (US$ 1 = R$ 5,50).`
  );

  out.push('## Como avaliar');
  out.push(
    'Este mesmo arquivo vai para quatro avaliadores: Claude, Fabrício, o professor e outra IA. Cada um lê as conversas abaixo e preenche a tabela de critérios da sua seção no fim, com notas de 1 (ruim) a 5 (excelente) e comentários citando o número da fala.'
  );

  out.push('## Resumo');
  out.push(summaryRows(withRuns));

  withRuns.forEach(({ info, runs }, caseIndex) => {
    out.push(`## Caso ${caseIndex + 1}: ${info.title}`);
    out.push(`**Cenário:** ${info.setting}`);
    out.push(`### Ficha do paciente (o que a IA do paciente recebeu)\n\n${quote(info.patientFacts)}\n\n**Jeito:** ${info.personality}`);
    out.push(`### Verdade clínica (só o preceptor recebeu)\n\n${quote(info.clinicalTruth)}`);
    out.push(`### Roteiro esperado\n\n${info.roteiro.map((step, i) => `${i + 1}. ${step}`).join('\n')}`);

    runs.forEach(({ comboLabel, models, runAt, result }) => {
      const stats = interventionStats(result.turns);
      out.push(`### ${info.title} · ${comboLabel}`);
      out.push(
        `Paciente: ${label(models.patient)} · Preceptor nas falas: ${label(models.preceptor)} · Feedback final: ${label(models.feedback ?? models.preceptor)} · Rodado em ${dateTime(runAt)} · Custo ${formatBrl(result.costUsd)}${stats.planned ? ` · Desvios pegos na hora: ${stats.caught} de ${stats.planned}` : ''} · Intervenções extras: ${stats.extra}`
      );
      if (result.error) out.push(`**Parou com erro:** ${result.error}`);
      out.push(conversation(info, result));
      out.push(`#### Feedback final do preceptor\n\n${result.feedback ? quote(result.feedback) : '*Sem feedback (o teste parou antes).*'}`);
    });
  });

  out.push('## Instruções para outra IA avaliar');
  out.push(`Copie este arquivo inteiro para a outra IA, junto com o texto abaixo:\n\n${quote(AI_PROMPT)}`);

  out.push('## Avaliações');
  for (const evaluator of ['Claude', 'Fabrício', 'Professor', 'Outra IA (qual: ______)']) {
    out.push(`### Avaliação: ${evaluator}`);
    out.push(rubricTable(combos));
    out.push('**Comentários (cite o caso e o número da fala):**\n\n\n\n**Combinação escolhida e por quê:**\n\n');
  }

  return `${out.join('\n\n')}\n`;
};
