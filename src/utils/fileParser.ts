import * as XLSX from 'xlsx';
import mammoth from 'mammoth';

export interface ParsedUploadPayload {
  fileName: string;
  fileType: 'pdf' | 'spreadsheet' | 'docx' | 'text';
  fileSizeBytes: number;
  textContent?: string;
  pdfBase64?: string;
  previewSummary: string;
}

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function sheetToMarkdown(sheet: XLSX.WorkSheet, sheetName: string): string {
  const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    return '';
  }

  const maxCols = Math.max(...nonEmptyRows.map((r) => r.length));
  const normalizeCell = (v: unknown) =>
    String(v ?? '')
      .replace(/\|/g, '/')
      .replace(/\r?\n/g, ' ')
      .trim();

  const headerRow = nonEmptyRows[0];
  const paddedHeader = Array.from({ length: maxCols }, (_, i) =>
    normalizeCell(headerRow[i]) || `Col ${i + 1}`
  );
  const separator = Array.from({ length: maxCols }, () => '---');

  const bodyLines = nonEmptyRows.slice(1).map((row) => {
    const cells = Array.from({ length: maxCols }, (_, i) => normalizeCell(row[i]));
    return `| ${cells.join(' | ')} |`;
  });

  return [
    `## Planilha: ${sheetName}`,
    `| ${paddedHeader.join(' | ')} |`,
    `| ${separator.join(' | ')} |`,
    ...bodyLines,
  ].join('\n');
}

export async function parseFinancialFile(file: File): Promise<ParsedUploadPayload> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('O arquivo excede o limite máximo de 15 MB.');
  }

  const lowerName = file.name.toLowerCase();

  // 1. PDF — native base64 inlineData for Gemini multimodal (and OpenRouter file fallback)
  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const pdfBase64 = arrayBufferToBase64(buffer);
    return {
      fileName: file.name,
      fileType: 'pdf',
      fileSizeBytes: file.size,
      pdfBase64,
      previewSummary: `Documento PDF (${(file.size / 1024).toFixed(0)} KB) pronto para leitura multimodal direta.`,
    };
  }

  // 2. Excel / CSV — client-side SheetJS conversion to structured Markdown tables
  if (
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv')
  ) {
    const buffer = await file.arrayBuffer();
    let workbook: XLSX.WorkBook;

    if (lowerName.endsWith('.csv')) {
      const bytes = new Uint8Array(buffer);
      let decodedText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      // Fallback to Windows-1252 for Brazilian ERP CSV exports containing replacement chars
      if (decodedText.includes('\uFFFD')) {
        decodedText = new TextDecoder('windows-1252').decode(bytes);
      }
      workbook = XLSX.read(decodedText, { type: 'string', FS: decodedText.includes(';') ? ';' : ',' });
    } else {
      workbook = XLSX.read(buffer, { type: 'array' });
    }

    const markdownSections: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const md = sheetToMarkdown(sheet, sheetName);
      if (md) markdownSections.push(md);
    }

    const textContent = markdownSections.join('\n\n---\n\n').trim();
    if (!textContent) {
      throw new Error('A planilha enviada está vazia ou não possui dados legíveis.');
    }

    return {
      fileName: file.name,
      fileType: 'spreadsheet',
      fileSizeBytes: file.size,
      textContent,
      previewSummary: `${workbook.SheetNames.length} aba(s) extraída(s): ${workbook.SheetNames.join(', ')}.`,
    };
  }

  // 3. Word (.docx) — client-side Mammoth extraction preserving text & table rows
  if (lowerName.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const rawResult = await mammoth.extractRawText({ arrayBuffer: buffer });

    // Convert HTML tables cleanly into pipe-delimited lines when present, otherwise use raw text
    let structuredText = rawResult.value.trim();
    if (htmlResult.value.includes('<table')) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlResult.value, 'text/html');
      const lines: string[] = [];

      doc.body.childNodes.forEach((node) => {
        if (node.nodeName === 'TABLE') {
          const tableEl = node as HTMLTableElement;
          const rows = Array.from(tableEl.querySelectorAll('tr'));
          rows.forEach((tr, rowIdx) => {
            const cells = Array.from(tr.querySelectorAll('th, td')).map((c) =>
              (c.textContent ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
            );
            if (cells.some(Boolean)) {
              lines.push(`| ${cells.join(' | ')} |`);
              if (rowIdx === 0) {
                lines.push(`| ${cells.map(() => '---').join(' | ')} |`);
              }
            }
          });
          lines.push('');
        } else {
          const text = (node.textContent ?? '').trim();
          if (text) lines.push(text);
        }
      });

      const joined = lines.join('\n').trim();
      if (joined.length > 0) {
        structuredText = joined;
      }
    }

    if (!structuredText) {
      throw new Error('O documento .docx não contém texto ou tabelas legíveis.');
    }

    return {
      fileName: file.name,
      fileType: 'docx',
      fileSizeBytes: file.size,
      textContent: structuredText,
      previewSummary: `Documento Word processado (${structuredText.length.toLocaleString('pt-BR')} caracteres extraídos).`,
    };
  }

  // 4. Plain text / Markdown fallback
  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    const textContent = (await file.text()).trim();
    if (!textContent) {
      throw new Error('O arquivo de texto está vazio.');
    }
    return {
      fileName: file.name,
      fileType: 'text',
      fileSizeBytes: file.size,
      textContent,
      previewSummary: `Arquivo de texto carregado (${textContent.length.toLocaleString('pt-BR')} caracteres).`,
    };
  }

  throw new Error(
    'Formato não suportado. Envie arquivos .pdf, .xlsx, .xls, .csv ou .docx.'
  );
}
