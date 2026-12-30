import PDFDocument from 'pdfkit';
import {
  cleanFileName,
  resolveExistingFilePath,
  storeFile,
} from '../files/files.service.js';

const MARGIN = 50;
const FOOTER_RESERVED = 40;

async function loadCompanyLogo(pool, company) {
  if (!company.logoFileId) return null;
  const { rows } = await pool.query(
    'SELECT "storageKey", extension FROM files WHERE id = $1',
    [company.logoFileId]
  );
  const file = rows[0];
  if (!file) return null;
  if (!['png', 'jpg', 'jpeg'].includes(String(file.extension).toLowerCase())) return null;
  return resolveExistingFilePath(file.storageKey);
}

function drawHeader(doc, company, logoPath) {
  const left = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const top = doc.page.margins.top;
  let textX = left;

  if (logoPath) {
    try {
      doc.image(logoPath, left, top, { fit: [64, 64] });
      textX = left + 78;
    } catch {
      textX = left;
    }
  }

  doc.font('Helvetica-Bold').fontSize(16).fillColor('#111111')
    .text(company.legalName || company.name, textX, top, { width: right - textX });

  const details = [];
  if (company.name && company.legalName && company.name !== company.legalName) details.push(company.name);
  if (company.nit) details.push(`NIT: ${company.nit}`);

  if (details.length > 0) {
    doc.font('Helvetica').fontSize(10).fillColor('#555555')
      .text(details.join('  |  '), textX, doc.y + 2, { width: right - textX });
  }

  const lineY = Math.max(doc.y + 12, top + 72);
  doc.moveTo(left, lineY).lineTo(right, lineY).strokeColor('#cccccc').lineWidth(1).stroke();
  doc.fillColor('#111111');
  doc.y = lineY + 18;
  doc.x = left;
}

function ensureSpace(doc, needed) {
  const bottom = doc.page.height - doc.page.margins.bottom - FOOTER_RESERVED;
  if (doc.y + needed > bottom) {
    doc.addPage();
  }
}

function drawTable(doc, table) {
  const headers = Array.isArray(table.headers) ? table.headers : [];
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const colCount = Math.max(headers.length, ...rows.map((row) => row.length), 1);
  const startX = doc.page.margins.left;
  const totalWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const colWidth = totalWidth / colCount;
  const padding = 5;

  const drawRow = (cells, isHeader, fill) => {
    doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    const heights = [];
    for (let i = 0; i < colCount; i += 1) {
      heights.push(doc.heightOfString(String(cells[i] ?? ''), { width: colWidth - padding * 2 }));
    }
    const rowHeight = Math.max(18, ...heights) + padding * 2;
    ensureSpace(doc, rowHeight + 4);

    const y = doc.y;
    if (fill) {
      doc.rect(startX, y, totalWidth, rowHeight).fill(fill);
    }
    for (let i = 0; i < colCount; i += 1) {
      doc.rect(startX + i * colWidth, y, colWidth, rowHeight)
        .strokeColor('#999999').lineWidth(0.5).stroke();
      doc.fillColor('#111111')
        .text(String(cells[i] ?? ''), startX + i * colWidth + padding, y + padding, {
          width: colWidth - padding * 2,
        });
    }
    doc.x = startX;
    doc.y = y + rowHeight;
  };

  ensureSpace(doc, 30);
  if (headers.length > 0) drawRow(headers, true, '#eeeeee');
  for (const row of rows) drawRow(row, false, null);
  doc.x = startX;
  doc.moveDown(0.6);
}

function renderPdf(company, options, logoPath) {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Title: options.title || 'Documento',
      Author: company.legalName || company.name,
      Creator: 'ExampleOffice',
    },
  });

  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  drawHeader(doc, company, logoPath);

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#111111')
    .text(options.title || 'Documento', left, doc.y, { width: contentWidth });
  if (options.subtitle) {
    doc.font('Helvetica').fontSize(11).fillColor('#555555')
      .text(options.subtitle, left, doc.y + 4, { width: contentWidth });
  }
  doc.fillColor('#111111');
  doc.moveDown(1);

  if (options.body) {
    doc.font('Helvetica').fontSize(10.5)
      .text(options.body, left, doc.y, { width: contentWidth, align: 'justify' });
    doc.moveDown(0.8);
  }

  for (const section of options.sections ?? []) {
    ensureSpace(doc, 40);
    if (section.heading) {
      doc.font('Helvetica-Bold').fontSize(13)
        .text(section.heading, left, doc.y, { width: contentWidth });
      doc.moveDown(0.3);
    }
    if (section.text) {
      doc.font('Helvetica').fontSize(10.5)
        .text(section.text, left, doc.y, { width: contentWidth, align: 'justify' });
      doc.moveDown(0.4);
    }
    for (const paragraph of section.paragraphs ?? []) {
      doc.font('Helvetica').fontSize(10.5)
        .text(paragraph, left, doc.y, { width: contentWidth, align: 'justify' });
      doc.moveDown(0.3);
    }
    for (const item of section.items ?? []) {
      doc.font('Helvetica').fontSize(10.5)
        .text(`• ${item}`, left + 10, doc.y, { width: contentWidth - 10 });
      doc.moveDown(0.2);
    }
    if (section.table) {
      doc.moveDown(0.3);
      drawTable(doc, section.table);
    }
    doc.moveDown(0.7);
  }

  // Pie de página con numeración en todas las páginas.
  const range = doc.bufferedPageRange();
  const total = range.count;
  const footerText = options.footer || `${company.name} · Documento generado por ExampleOffice`;
  for (let index = range.start; index < range.start + total; index += 1) {
    doc.switchToPage(index);
    const originalBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const footerY = doc.page.height - 34;
    doc.font('Helvetica').fontSize(8).fillColor('#777777');
    doc.text(footerText, left, footerY, { width: contentWidth - 90, lineBreak: false });
    doc.text(`Página ${index - range.start + 1} de ${total}`, left, footerY, {
      width: contentWidth,
      align: 'right',
      lineBreak: false,
    });
    doc.page.margins.bottom = originalBottom;
  }
  doc.fillColor('#111111');

  doc.end();
  return finished;
}

export async function generatePdfDocument({ company, pool, ...options }) {
  const logoPath = await loadCompanyLogo(pool, company);
  const buffer = await renderPdf(company, options, logoPath);

  let name = cleanFileName(options.fileName?.trim() || `${options.title || 'documento'}.pdf`);
  if (!name.toLowerCase().endsWith('.pdf')) name = `${name}.pdf`;

  return storeFile(pool, {
    kind: 'generate',
    extension: 'pdf',
    mimeType: 'application/pdf',
    name,
    buffer,
  });
}
