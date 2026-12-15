import { jsPDF } from 'jspdf';
import autoTable, { type CellHookData } from 'jspdf-autotable';
import type {
  CustomerDueAccountSummary,
  CustomerDueMonthlyRow,
} from '../types';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatRs(amount: number): string {
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function hasNonAscii(text: string): boolean {
  return /[^\x20-\x7E\n\r\t]/.test(text);
}

/**
 * Renders Unicode (including Bengali) text onto a high-DPI offscreen canvas
 * so jsPDF tables display Bengali customer names and notes cleanly without font garbling.
 */
function renderUnicodeTextToDataUrl(
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  isBold: boolean,
  textColorHex: string,
  align: 'left' | 'right' | 'center'
): { dataUrl: string; widthMm: number; heightMm: number } | null {
  if (typeof document === 'undefined') return null;

  const pxPerMm = 11.8; // ~300 DPI crispness
  const widthPx = Math.max(40, Math.floor(maxWidthMm * pxPerMm));
  const fontSizePx = Math.max(18, Math.round(fontSizePt * 4.1));
  const lineHeightPx = Math.round(fontSizePx * 1.32);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fontSpec = `${isBold ? '700 ' : '400 '}${fontSizePx}px "Noto Sans Bengali", "Inter", system-ui, sans-serif`;
  ctx.font = fontSpec;

  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= widthPx - 8) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  if (lines.length === 0) return null;

  const heightPx = Math.max(lineHeightPx + 4, lines.length * lineHeightPx + 6);
  canvas.width = widthPx;
  canvas.height = heightPx;

  ctx.font = fontSpec;
  ctx.fillStyle = textColorHex;
  ctx.textBaseline = 'top';
  ctx.textAlign = align;

  const x =
    align === 'right' ? widthPx - 4 : align === 'center' ? widthPx / 2 : 4;

  lines.forEach((line, idx) => {
    ctx.fillText(line, x, 3 + idx * lineHeightPx);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: widthPx / pxPerMm,
    heightMm: heightPx / pxPerMm,
  };
}

function createUnicodeCellHooks() {
  const unicodeMap = new Map<string, string>();

  const keyFor = (data: CellHookData) =>
    `${data.section}:${data.row.index}:${data.column.index}`;

  return {
    didParseCell(data: CellHookData) {
      const raw = Array.isArray(data.cell.text)
        ? data.cell.text.join('\n')
        : String(data.cell.raw ?? '');
      if (raw && hasNonAscii(raw)) {
        unicodeMap.set(keyFor(data), raw);
        // Reserve approximate line height with spaces so autoTable sizes the row neatly
        const lineCount = Math.max(1, raw.split(/\r?\n/).length);
        data.cell.text = Array.from({ length: lineCount }, () => ' ');
      }
    },
    didDrawCell(data: CellHookData) {
      const original = unicodeMap.get(keyFor(data));
      if (!original) return;

      const padLeft = data.cell.padding('left');
      const padRight = data.cell.padding('right');
      const padTop = data.cell.padding('top');
      const availWidth = Math.max(10, data.cell.width - padLeft - padRight);
      const fontSize = data.cell.styles.fontSize || 8.5;
      const isBold = data.cell.styles.fontStyle === 'bold';
      const align =
        data.cell.styles.halign === 'right' || data.cell.styles.halign === 'center'
          ? data.cell.styles.halign
          : 'left';

      const color = Array.isArray(data.cell.styles.textColor)
        ? `rgb(${data.cell.styles.textColor.join(',')})`
        : '#0f172a';

      const rendered = renderUnicodeTextToDataUrl(
        original,
        availWidth,
        fontSize,
        isBold,
        color,
        align
      );
      if (!rendered) return;

      const maxH = Math.max(3, data.cell.height - padTop - data.cell.padding('bottom'));
      const scale = rendered.heightMm > maxH ? maxH / rendered.heightMm : 1;
      const drawW = rendered.widthMm * scale;
      const drawH = rendered.heightMm * scale;

      data.doc.addImage(
        rendered.dataUrl,
        'PNG',
        data.cell.x + padLeft,
        data.cell.y + padTop,
        drawW,
        drawH
      );
    },
  };
}

function drawPdfHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  generatedDate: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(0, 59, 115); // #003B73
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('HIRAK GAS STORE', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(title, 14, 18);

  doc.setFontSize(8.5);
  doc.text(`Generated: ${generatedDate}`, pageWidth - 14, 11, { align: 'right' });
  doc.text(subtitle, pageWidth - 14, 18, { align: 'right' });

  doc.setTextColor(15, 23, 42);
}

function drawPdfFooters(doc: jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `HIRAK GAS STORE - Customer Due Report  |  Page ${i} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }
}

/**
 * 1. Monthly Customer Due Report PDF
 */
export function downloadMonthlyDueReportPdf(params: {
  year: number;
  month: number;
  rows: CustomerDueMonthlyRow[];
  totals: {
    openingDue: number;
    newDueAdded: number;
    paymentReceived: number;
    closingDue: number;
  };
  generatedDate: string;
}): string {
  const { year, month, rows, totals, generatedDate } = params;
  const monthLabel = `${MONTH_NAMES[month - 1] ?? `Month ${month}`} ${year}`;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const unicodeHooks = createUnicodeCellHooks();

  drawPdfHeader(
    doc,
    'Monthly Customer Due Report',
    `Period: ${monthLabel}`,
    generatedDate
  );

  // Summary strip
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 30, 269, 14, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Opening Due: ${formatRs(totals.openingDue)}`, 18, 39);
  doc.text(`New Due Added: ${formatRs(totals.newDueAdded)}`, 86, 39);
  doc.setTextColor(4, 120, 87);
  doc.text(`Payment Received: ${formatRs(totals.paymentReceived)}`, 156, 39);
  doc.setTextColor(185, 28, 28);
  doc.text(`Closing Due: ${formatRs(totals.closingDue)}`, 230, 39);
  doc.setTextColor(15, 23, 42);

  const tableRows = rows.map((row, idx) => {
    const notesSummary =
      row.monthTransactions.length > 0
        ? row.monthTransactions
            .map(
              (tx) =>
                `${tx.date} [${tx.type === 'due' ? '+' : '-'}${tx.amount}] ${tx.note || (tx.type === 'payment' ? 'Payment' : 'Due')}`
            )
            .join('\n')
        : 'Carried forward balance';

    return [
      String(idx + 1),
      row.account.customerName,
      row.account.mobileNumber || '-',
      formatRs(row.openingDue),
      formatRs(row.newDueAdded),
      formatRs(row.paymentReceived),
      formatRs(row.closingDue),
      notesSummary,
    ];
  });

  autoTable(doc, {
    startY: 48,
    head: [
      [
        '#',
        'Customer Name',
        'Mobile Number',
        'Opening Due',
        'New Due (+)',
        'Received (-)',
        'Closing Due',
        'Transaction Notes & Dates',
      ],
    ],
    body: tableRows,
    foot: [
      [
        '',
        'TOTAL',
        `${rows.length} customer(s)`,
        formatRs(totals.openingDue),
        formatRs(totals.newDueAdded),
        formatRs(totals.paymentReceived),
        formatRs(totals.closingDue),
        '',
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5, valign: 'top' },
    headStyles: { fillColor: [0, 59, 115], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 40 },
      2: { cellWidth: 30 },
      3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 26, halign: 'right' },
      6: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 83 },
    },
    didParseCell: unicodeHooks.didParseCell,
    didDrawCell: unicodeHooks.didDrawCell,
  });

  drawPdfFooters(doc);

  const safeMonth = String(month).padStart(2, '0');
  const filename = `hirak-customer-due-monthly-${year}-${safeMonth}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * 2. All Pending Customers Report PDF
 */
export function downloadPendingCustomersReportPdf(params: {
  summaries: CustomerDueAccountSummary[];
  generatedDate: string;
}): string {
  const { summaries, generatedDate } = params;
  const pending = summaries.filter((s) => s.currentDue > 0);
  const totalPending = pending.reduce((acc, s) => acc + s.currentDue, 0);
  const totalReceived = pending.reduce((acc, s) => acc + s.totalReceived, 0);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const unicodeHooks = createUnicodeCellHooks();

  drawPdfHeader(
    doc,
    'All Pending Customers Due Report',
    `Pending Customers: ${pending.length}`,
    generatedDate
  );

  doc.setFillColor(254, 242, 242);
  doc.roundedRect(14, 30, 182, 13, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(185, 28, 28);
  doc.text(`Total Pending Due: ${formatRs(totalPending)}`, 18, 38);
  doc.setTextColor(15, 23, 42);
  doc.text(`Customers to Contact: ${pending.length}`, 132, 38);

  const body = pending.map((s, idx) => [
    String(idx + 1),
    s.account.customerName,
    s.account.mobileNumber || '-',
    s.account.customerAddress || '-',
    s.lastTransactionDate || '-',
    formatRs(s.totalDueAdded),
    formatRs(s.totalReceived),
    formatRs(s.currentDue),
  ]);

  autoTable(doc, {
    startY: 47,
    head: [
      [
        '#',
        'Customer Name',
        'Mobile Number',
        'Address',
        'Last Date',
        'Total Due',
        'Received',
        'Pending Due',
      ],
    ],
    body,
    foot: [
      [
        '',
        'TOTAL',
        `${pending.length} pending`,
        '',
        '',
        '',
        formatRs(totalReceived),
        formatRs(totalPending),
      ],
    ],
    styles: { fontSize: 8, cellPadding: 2.2, valign: 'top' },
    headStyles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 32 },
      2: { cellWidth: 25 },
      3: { cellWidth: 34 },
      4: { cellWidth: 20 },
      5: { cellWidth: 21, halign: 'right' },
      6: { cellWidth: 21, halign: 'right' },
      7: { cellWidth: 21, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: unicodeHooks.didParseCell,
    didDrawCell: unicodeHooks.didDrawCell,
  });

  drawPdfFooters(doc);

  const filename = `hirak-pending-due-customers-${generatedDate}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * 3. Individual Customer Transaction History PDF
 */
export function downloadIndividualCustomerHistoryPdf(params: {
  summary: CustomerDueAccountSummary;
  generatedDate: string;
}): string {
  const { summary, generatedDate } = params;
  const { account, transactions } = summary;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const unicodeHooks = createUnicodeCellHooks();

  drawPdfHeader(
    doc,
    'Customer Due Account Statement',
    `Current Balance: ${formatRs(summary.currentDue)}`,
    generatedDate
  );

  // Customer info block via compact 2-col table so Bengali name/address render cleanly
  autoTable(doc, {
    startY: 31,
    theme: 'plain',
    body: [
      ['Customer Name', account.customerName, 'Current Outstanding Due', formatRs(summary.currentDue)],
      ['Mobile Number', account.mobileNumber || '-', 'Total Due Added (+)', formatRs(summary.totalDueAdded)],
      ['Address', account.customerAddress || '-', 'Total Received (-)', formatRs(summary.totalReceived)],
    ],
    styles: { fontSize: 9, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: 'bold', textColor: [71, 85, 105] },
      1: { cellWidth: 66, fontStyle: 'bold', textColor: [15, 23, 42] },
      2: { cellWidth: 46, fontStyle: 'bold', textColor: [71, 85, 105] },
      3: { cellWidth: 38, halign: 'right', fontStyle: 'bold', textColor: [0, 59, 115] },
    },
    didParseCell: unicodeHooks.didParseCell,
    didDrawCell: unicodeHooks.didDrawCell,
  });

  const lastY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 56;

  const body = transactions.map((tx, idx) => [
    String(idx + 1),
    tx.date,
    tx.note || (tx.isOpeningEntry ? 'Opening Due' : tx.type === 'payment' ? 'Payment Received' : 'Due Added'),
    tx.type === 'due' ? formatRs(tx.amount) : '-',
    tx.type === 'payment' ? formatRs(tx.amount) : '-',
    formatRs(tx.runningBalance),
  ]);

  autoTable(doc, {
    startY: lastY + 5,
    head: [
      [
        '#',
        'Date',
        'Note / Purpose',
        'Due Added (+)',
        'Payment Received (-)',
        'Remaining Due',
      ],
    ],
    body,
    foot: [
      [
        '',
        'TOTAL',
        `${transactions.length} transaction(s)`,
        formatRs(summary.totalDueAdded),
        formatRs(summary.totalReceived),
        formatRs(summary.currentDue),
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.5, valign: 'top' },
    headStyles: { fillColor: [0, 59, 115], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 24 },
      2: { cellWidth: 64 },
      3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: unicodeHooks.didParseCell,
    didDrawCell: unicodeHooks.didDrawCell,
  });

  drawPdfFooters(doc);

  const safeSlug = account.customerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'customer';
  const filename = `hirak-due-statement-${safeSlug}-${generatedDate}.pdf`;
  doc.save(filename);
  return filename;
}
