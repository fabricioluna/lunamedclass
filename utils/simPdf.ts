import type { AttendanceReport, ReportSpeaker } from './simAttendanceReport';

// Desenho do PDF do atendimento (pedido do usuário em 2026-12-15): cabeçalho com a logo, cartão do
// caso com a foto do paciente, a conversa em faixas coloridas por quem fala, os ECGs como imagem e o
// feedback do preceptor. jsPDF é carregado só quando o botão é clicado.

const NAVY: [number, number, number] = [0, 51, 102];
const GOLD: [number, number, number] = [212, 160, 23];

const FILL: Record<ReportSpeaker, [number, number, number]> = {
  aluno: [235, 244, 255],
  paciente: [255, 248, 230],
  preceptor: [243, 236, 255],
  ajuda: [243, 236, 255],
  resultado: [243, 244, 246],
};
const WHO_COLOR: Record<ReportSpeaker, [number, number, number]> = {
  aluno: [29, 78, 216],
  paciente: [180, 110, 0],
  preceptor: [109, 40, 217],
  ajuda: [109, 40, 217],
  resultado: [75, 85, 99],
};

interface LoadedImage {
  dataUrl: string;
  ratio: number;
}

// Imagens reduzidas antes de entrar no PDF, para o arquivo não passar de 1 a 2 MB.
const loadImage = (src: string, format: 'image/png' | 'image/jpeg', maxWidth: number): Promise<LoadedImage | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, maxWidth / img.naturalWidth);
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve({ dataUrl: canvas.toDataURL(format, 0.82), ratio: img.naturalWidth / img.naturalHeight });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

export const downloadAttendancePdf = async (report: AttendanceReport, fileName: string): Promise<void> => {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const imagePaths = Array.from(new Set(report.lines.map((l) => l.image).filter((p): p is string => Boolean(p))));
  const [logo, portrait, ...examImages] = await Promise.all([
    loadImage('/logo.png', 'image/png', 420),
    report.portrait ? loadImage(report.portrait, 'image/jpeg', 320) : Promise.resolve(null),
    ...imagePaths.map((p) => loadImage(p, 'image/jpeg', 1500)),
  ]);
  const imageByPath = new Map(imagePaths.map((p, i) => [p, examImages[i]] as const));

  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  // Cabeçalho: faixa azul com a logo num cartão branco e a linha dourada.
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 30, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 30, pageW, 1.2, 'F');
  if (logo) {
    const h = 16;
    const w = h * logo.ratio;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin - 2, 7 - 2, w + 4, h + 4, 2, 2, 'F');
    doc.addImage(logo.dataUrl, 'PNG', margin, 7, w, h);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PLANTÃO VIRTUAL', pageW - margin, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Relatório de atendimento', pageW - margin, 20, { align: 'right' });
  doc.text(report.dateLabel, pageW - margin, 25, { align: 'right' });

  // Cartão do caso.
  let y = 38;
  const cardH = 34;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentW, cardH, 3, 3, 'FD');
  let textX = margin + 5;
  if (portrait) {
    doc.addImage(portrait.dataUrl, 'JPEG', margin + 3, y + 3, cardH - 6, cardH - 6);
    textX = margin + cardH + 2;
  }
  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(report.title, textX, y + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(doc.splitTextToSize(report.setting, pageW - margin - 4 - textX), textX, y + 15);
  const factW = (pageW - margin - 4 - textX) / report.facts.length;
  report.facts.forEach((f, i) => {
    const fx = textX + i * factW;
    doc.setFontSize(7);
    doc.setTextColor(156, 163, 175);
    doc.text(f.label.toUpperCase(), fx, y + 25);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(f.value, fx, y + 30.5);
    doc.setFont('helvetica', 'normal');
  });
  y += cardH + 8;

  const sectionTitle = (title: string) => {
    if (y > pageH - 30) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(title.toUpperCase(), margin, y);
    doc.setFillColor(...GOLD);
    doc.rect(margin, y + 1.8, 18, 0.8, 'F');
    y += 6;
  };

  // Conversa: uma linha por fala; a imagem do exame entra numa linha própria logo abaixo.
  sectionTitle('Atendimento');
  const whoW = 32;
  const imageW = contentW - whoW - 4;
  type Row = { speaker: ReportSpeaker; image?: LoadedImage };
  const rows: Row[] = [];
  const body: { content: string; styles?: Record<string, unknown> }[][] = [];
  report.lines.forEach((line) => {
    rows.push({ speaker: line.speaker });
    body.push([{ content: line.who }, { content: line.text }]);
    const image = line.image ? imageByPath.get(line.image) : undefined;
    if (image) {
      rows.push({ speaker: line.speaker, image });
      body.push([{ content: '' }, { content: '', styles: { minCellHeight: imageW / image.ratio + 4 } }]);
    }
  });
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: 16, bottom: 18 },
    rowPageBreak: 'avoid',
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.4, textColor: [31, 41, 55], overflow: 'linebreak' },
    columnStyles: { 0: { cellWidth: whoW, fontStyle: 'bold', fontSize: 8 }, 1: { cellWidth: contentW - whoW } },
    didParseCell: (data) => {
      const row = rows[data.row.index];
      if (!row) return;
      data.cell.styles.fillColor = FILL[row.speaker];
      if (data.column.index === 0) data.cell.styles.textColor = WHO_COLOR[row.speaker];
      if (row.speaker === 'resultado' && data.column.index === 1) data.cell.styles.fontStyle = 'italic';
    },
    didDrawCell: (data) => {
      const row = rows[data.row.index];
      if (!row?.image || data.column.index !== 1) return;
      doc.addImage(row.image.dataUrl, 'JPEG', data.cell.x + 2, data.cell.y + 2, imageW, imageW / row.image.ratio);
    },
  });
  // jspdf-autotable anexa "lastAutoTable" ao documento em tempo de execução, sem declarar nos tipos.
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;

  // Feedback do preceptor: faixa verde-clara linha a linha (assim a "caixa" continua certa na quebra de página).
  if (report.feedbackBlocks.length > 0) {
    sectionTitle('Feedback do preceptor');
    const fontSize = 9.5;
    const lineH = fontSize * 0.3528 * 1.25;
    const padX = 5;
    const paint = (h: number) => {
      doc.setFillColor(236, 253, 245);
      doc.rect(margin, y, contentW, h, 'F');
      doc.setFillColor(16, 185, 129);
      doc.rect(margin, y, 1, h, 'F');
    };
    const newPageIfNeeded = (h: number) => {
      if (y + h > pageH - 18) {
        doc.addPage();
        y = 18;
      }
    };
    paint(3);
    y += 3;
    report.feedbackBlocks.forEach((block, bi) => {
      doc.setFont('helvetica', block.heading ? 'bold' : 'normal');
      doc.setFontSize(block.heading ? 10.5 : fontSize);
      const gap = block.heading && bi > 0 ? 2.5 : 0;
      if (gap) {
        newPageIfNeeded(gap);
        paint(gap);
        y += gap;
      }
      (doc.splitTextToSize(block.text, contentW - padX * 2) as string[]).forEach((line) => {
        newPageIfNeeded(lineH);
        paint(lineH);
        doc.setTextColor(...(block.heading ? NAVY : ([6, 78, 59] as [number, number, number])));
        doc.text(line, margin + padX, y + lineH * 0.75);
        y += lineH;
      });
    });
    paint(3);
    y += 10;
  }

  if (y > pageH - 26) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(156, 163, 175);
  doc.text(doc.splitTextToSize(report.adminNote, contentW), margin, y + 2);

  // Rodapé em todas as páginas.
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(156, 163, 175);
    doc.text('Luna MedClass · Plantão Virtual', margin, pageH - 7);
    doc.text(`Página ${p} de ${pages}`, pageW - margin, pageH - 7, { align: 'right' });
  }

  doc.save(fileName);
};
