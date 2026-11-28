import * as XLSX from 'xlsx';
import mammoth from 'mammoth';

export interface ParsedUploadPayload {
  fileName: string;
  mimeType: string;
  contentType: 'text' | 'base64';
  data: string;
}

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

function htmlTablesToStructuredText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines: string[] = [];

  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) lines.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'table') {
      lines.push('');
      const rows = Array.from(el.querySelectorAll('tr'));
      rows.forEach((tr, rowIdx) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          (cell.textContent ?? '').replace(/\s+/g, ' ').trim()
        );
        if (cells.some((c) => c.length > 0)) {
          lines.push(`| ${cells.join(' | ')} |`);
          if (rowIdx === 0) {
            lines.push(`| ${cells.map(() => '---').join(' | ')} |`);
          }
        }
      });
      lines.push('');
      return;
    }

    if (['p', 'h1', 'h2', 'h3', 'h4', 'li'].includes(tag)) {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text) lines.push(text);
      return;
    }

    Array.from(el.childNodes).forEach(walk);
  }

  walk(doc.body);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function parseFinancialFile(file: File): Promise<ParsedUploadPayload> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    return {
      fileName: file.name,
      mimeType: 'application/pdf',
      contentType: 'base64',
      data: arrayBufferToBase64(buffer),
    };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sections: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
        header: 1,
        defval: '',
        raw: false,
      });

      const nonEmptyRows = rows.filter((row) =>
        row.some((cell) => String(cell ?? '').trim() !== '')
      );

      if (nonEmptyRows.length === 0) continue;

      const maxCols = Math.max(...nonEmptyRows.map((r) => r.length));
      const mdRows = nonEmptyRows.map((row, idx) => {
        const padded = Array.from({ length: maxCols }, (_, i) =>
          String(row[i] ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
        );
        const line = `| ${padded.join(' | ')} |`;
        if (idx === 0) {
          return `${line}\n| ${padded.map(() => '---').join(' | ')} |`;
        }
        return line;
      });

      sections.push(`### Planilha: ${sheetName}\n${mdRows.join('\n')}`);
    }

    const structuredMarkdown = sections.join('\n\n').trim();
    if (!structuredMarkdown) {
      throw new Error('A planilha enviada não contém dados tabulares legíveis.');
    }

    return {
      fileName: file.name,
      mimeType: 'text/markdown',
      contentType: 'text',
      data: structuredMarkdown,
    };
  }

  if (lower.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const structured = htmlTablesToStructuredText(htmlResult.value);

    if (!structured) {
      const rawResult = await mammoth.extractRawText({ arrayBuffer: buffer });
      if (!rawResult.value.trim()) {
        throw new Error('O documento .docx não contém texto ou tabelas extraíveis.');
      }
      return {
        fileName: file.name,
        mimeType: 'text/plain',
        contentType: 'text',
        data: rawResult.value.trim(),
      };
    }

    return {
      fileName: file.name,
      mimeType: 'text/markdown',
      contentType: 'text',
      data: structured,
    };
  }

  throw new Error(
    'Formato não suportado. Utilize arquivos .pdf, .xlsx, .xls, .csv ou .docx.'
  );
}
