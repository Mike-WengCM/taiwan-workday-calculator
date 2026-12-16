import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

/**
 * 將已渲染的白底 ReportTemplate 容器逐區塊擷取並自動組裝為 A4 PDF，
 * 確保月曆卡片與表格區段絕不在換頁處被腰斬。
 */
export async function exportReportToPdf(
  containerEl: HTMLElement,
  filename: string,
): Promise<void> {
  const blocks = Array.from(
    containerEl.querySelectorAll<HTMLElement>('[data-pdf-block]'),
  );
  if (blocks.length === 0) {
    throw new Error('找不到可匯出的報表內容');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const marginTop = 12;
  const marginBottom = 14;
  const contentW = pageW - marginX * 2;
  const usableH = pageH - marginTop - marginBottom;
  const blockGapMm = 3.2;

  let cursorY = marginTop;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const rect = block.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;

    const dataUrl = await toPng(block, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });

    const imgW = contentW;
    const imgH = (rect.height / rect.width) * imgW;

    // If block doesn't fit remaining page space (and we are not at top of page), start new page
    if (cursorY > marginTop && cursorY + imgH > marginTop + usableH) {
      pdf.addPage();
      cursorY = marginTop;
    }

    // If a single block is taller than a whole A4 page, scale down proportionally to fit
    if (imgH > usableH) {
      const scale = usableH / imgH;
      const scaledW = imgW * scale;
      const offsetX = marginX + (contentW - scaledW) / 2;
      pdf.addImage(dataUrl, 'PNG', offsetX, cursorY, scaledW, usableH, undefined, 'FAST');
      cursorY += usableH + blockGapMm;
    } else {
      pdf.addImage(dataUrl, 'PNG', marginX, cursorY, imgW, imgH, undefined, 'FAST');
      cursorY += imgH + blockGapMm;
    }
  }

  // Add page numbers in crisp ASCII so no CJK font embedding is needed
  const totalPages = pdf.getNumberOfPages();
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.text(`Page ${p} / ${totalPages}`, pageW - marginX, pageH - 6, { align: 'right' });
  }

  pdf.save(filename);
}
