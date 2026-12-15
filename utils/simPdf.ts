import type { jsPDF } from 'jspdf';
import type { FeedbackKind } from './feedbackSections';
import type { AttendanceReport, ReportSpeaker } from './simAttendanceReport';

// PDFs do Plantão Virtual (pedidos do usuário em 2026-12-15): o relatório completo do atendimento e o
// feedback do preceptor sozinho. Os dois têm o mesmo cabeçalho com a logo, o cartão do caso com a foto
// e o feedback em seções coloridas. jsPDF é carregado só quando o botão é clicado.

type RGB = [number, number, number];
const NAVY: RGB = [0, 51, 102];
const GOLD: RGB = [212, 160, 23];

const FILL: Record<ReportSpeaker, RGB> = {
  aluno: [235, 244, 255],
  paciente: [255, 248, 230],
  preceptor: [243, 236, 255],
  ajuda: [243, 236, 255],
  resultado: [243, 244, 246],
};
const WHO_COLOR: Record<ReportSpeaker, RGB> = {
  aluno: [29, 78, 216],
  paciente: [180, 110, 0],
  preceptor: [109, 40, 217],
  ajuda: [109, 40, 217],
  resultado: [75, 85, 99],
};
const SECTION_COLOR: Record<FeedbackKind, { fill: RGB; bar: RGB; title: RGB }> = {
  bem: { fill: [236, 253, 245], bar: [16, 185, 129], title: [6, 95, 70] },
  faltou: { fill: [255, 251, 235], bar: [245, 158, 11], title: [146, 64, 14] },
  perigo: { fill: [254, 242, 242], bar: [239, 68, 68], title: [153, 27, 27] },
  proximo: { fill: [239, 246, 255], bar: [59, 130, 246], title: [30, 64, 175] },
  geral: { fill: [248, 250, 252], bar: [148, 163, 184], title: NAVY },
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

// Estado de desenho compartilhado: documento, medidas e a posição vertical atual.
class Page {
  y = 0;
  readonly w: number;
  readonly h: number;
  readonly margin = 14;
  readonly contentW: number;

  constructor(readonly doc: jsPDF) {
    this.w = doc.internal.pageSize.getWidth();
    this.h = doc.internal.pageSize.getHeight();
    this.contentW = this.w - this.margin * 2;
  }

  ensure(height: number) {
    if (this.y + height > this.h - 18) {
      this.doc.addPage();
      this.y = 18;
    }
  }

  header(logo: LoadedImage | null, subtitle: string, dateLabel: string) {
    const { doc, w, margin } = this;
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, w, 30, 'F');
    doc.setFillColor(...GOLD);
    doc.rect(0, 30, w, 1.2, 'F');
    if (logo) {
      const lh = 16;
      const lw = lh * logo.ratio;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin - 2, 5, lw + 4, lh + 4, 2, 2, 'F');
      doc.addImage(logo.dataUrl, 'PNG', margin, 7, lw, lh);
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('PLANTÃO VIRTUAL', w - margin, 14, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(subtitle, w - margin, 20, { align: 'right' });
    doc.text(dateLabel, w - margin, 25, { align: 'right' });
    this.y = 38;
  }

  caseCard(report: AttendanceReport, portrait: LoadedImage | null) {
    const { doc, margin, contentW, w } = this;
    const y = this.y;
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
    doc.text(doc.splitTextToSize(report.setting, w - margin - 4 - textX), textX, y + 15);
    const factW = (w - margin - 4 - textX) / report.facts.length;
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
    this.y = y + cardH + 8;
  }

  sectionTitle(title: string) {
    const { doc, margin } = this;
    this.ensure(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(title.toUpperCase(), margin, this.y);
    doc.setFillColor(...GOLD);
    doc.rect(margin, this.y + 1.8, 18, 0.8, 'F');
    this.y += 6;
  }

  // Cada seção do feedback é uma faixa colorida com barra lateral; desenhada linha a linha, ela
  // continua certa quando quebra de página.
  feedback(report: AttendanceReport) {
    const { doc, margin, contentW } = this;
    const fontSize = 9.5;
    const lineH = fontSize * 0.3528 * 1.3;
    const padX = 6;
    report.feedbackSections.forEach((section) => {
      const color = SECTION_COLOR[section.kind];
      const paint = (height: number) => {
        doc.setFillColor(...color.fill);
        doc.rect(margin, this.y, contentW, height, 'F');
        doc.setFillColor(...color.bar);
        doc.rect(margin, this.y, 1.4, height, 'F');
      };
      this.ensure(8 + lineH * 2);
      paint(8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...color.title);
      doc.text(section.title.toUpperCase(), margin + padX, this.y + 5.8);
      this.y += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fontSize);
      section.items.forEach((item) => {
        const lines = doc.splitTextToSize(item, contentW - padX * 2 - 4) as string[];
        lines.forEach((line, i) => {
          this.ensure(lineH);
          paint(lineH);
          doc.setTextColor(31, 41, 55);
          if (i === 0) {
            doc.setFillColor(...color.bar);
            doc.circle(margin + padX + 0.8, this.y + lineH * 0.55, 0.7, 'F');
          }
          doc.text(line, margin + padX + 4, this.y + lineH * 0.75);
          this.y += lineH;
        });
        paint(1);
        this.y += 1;
      });
      paint(2.5);
      this.y += 2.5 + 4;
    });
  }

  note(text: string) {
    const { doc, margin, contentW } = this;
    this.ensure(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(156, 163, 175);
    doc.text(doc.splitTextToSize(text, contentW), margin, this.y + 2);
  }

  footer() {
    const { doc, margin, w, h } = this;
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, h - 12, w - margin, h - 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(156, 163, 175);
      doc.text('Luna MedClass · Plantão Virtual', margin, h - 7);
      doc.text(`Página ${p} de ${pages}`, w - margin, h - 7, { align: 'right' });
    }
  }
}

const newDoc = async () => {
  const { jsPDF: JsPDF } = await import('jspdf');
  return new JsPDF({ unit: 'mm', format: 'a4' });
};

const loadCommon = (report: AttendanceReport) =>
  Promise.all([
    loadImage('/logo.png', 'image/png', 420),
    report.portrait ? loadImage(report.portrait, 'image/jpeg', 320) : Promise.resolve(null),
  ]);

export const downloadFeedbackPdf = async (report: AttendanceReport, fileName: string): Promise<void> => {
  const [doc, [logo, portrait]] = await Promise.all([newDoc(), loadCommon(report)]);
  const page = new Page(doc);
  page.header(logo, 'Feedback do preceptor', report.dateLabel);
  page.caseCard(report, portrait);
  page.sectionTitle('Feedback do preceptor');
  page.feedback(report);
  page.footer();
  doc.save(fileName);
};

export const downloadAttendancePdf = async (report: AttendanceReport, fileName: string): Promise<void> => {
  const imagePaths = Array.from(new Set(report.lines.map((l) => l.image).filter((p): p is string => Boolean(p))));
  const [doc, [logo, portrait], { default: autoTable }, examImages] = await Promise.all([
    newDoc(),
    loadCommon(report),
    import('jspdf-autotable'),
    Promise.all(imagePaths.map((p) => loadImage(p, 'image/jpeg', 1500))),
  ]);
  const imageByPath = new Map(imagePaths.map((p, i) => [p, examImages[i]] as const));
  const page = new Page(doc);
  page.header(logo, 'Relatório de atendimento', report.dateLabel);
  page.caseCard(report, portrait);

  // Conversa: uma linha por fala; a imagem do exame entra numa linha própria logo abaixo.
  page.sectionTitle('Atendimento');
  const whoW = 32;
  const imageW = page.contentW - whoW - 4;
  const rows: { speaker: ReportSpeaker; image?: LoadedImage }[] = [];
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
    startY: page.y,
    margin: { left: page.margin, right: page.margin, top: 16, bottom: 18 },
    rowPageBreak: 'avoid',
    body,
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.4, textColor: [31, 41, 55], overflow: 'linebreak' },
    columnStyles: { 0: { cellWidth: whoW, fontStyle: 'bold', fontSize: 8 }, 1: { cellWidth: page.contentW - whoW } },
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
  page.y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? page.y) + 10;

  if (report.feedbackSections.length > 0) {
    page.sectionTitle('Feedback do preceptor');
    page.feedback(report);
  }
  page.note(report.adminNote);
  page.footer();
  doc.save(fileName);
};
