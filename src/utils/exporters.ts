import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  FinancialAnalysisResult,
  FundamentalIndicator,
  RiskLevel,
  StatementLineItem,
} from '../types/financial';
import {
  formatIndicatorValue,
  formatMoney,
  formatPercent,
} from './formatters';

function buildSafeFileSlug(empresa: string, periodo: string): string {
  const cleanName = empresa
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const cleanPeriod = periodo.replace(/[^a-zA-Z0-9_-]+/g, '_');
  return `FinSight_${cleanName || 'Analise'}_${cleanPeriod || 'Relatorio'}`;
}

function getRiskRgb(nivel: RiskLevel): [number, number, number] {
  switch (nivel) {
    case 'Baixo':
      return [5, 150, 105];
    case 'Moderado':
      return [217, 119, 6];
    case 'Elevado':
      return [194, 65, 12];
    case 'Crítico':
      return [220, 38, 38];
  }
}

function getRiskHex(nivel: RiskLevel): string {
  switch (nivel) {
    case 'Baixo':
      return '059669';
    case 'Moderado':
      return 'D97706';
    case 'Elevado':
      return 'C2410C';
    case 'Crítico':
      return 'DC2626';
  }
}

function getStatusRgb(status: FundamentalIndicator['status']): [number, number, number] {
  switch (status) {
    case 'Saudável':
      return [5, 150, 105];
    case 'Atenção':
      return [217, 119, 6];
    case 'Crítico':
      return [220, 38, 38];
    default:
      return [100, 116, 139];
  }
}

export async function exportToPdf(analysis: FinancialAnalysisResult): Promise<void> {
  const {
    auditoriaDados,
    saldosBalanco,
    saldosDre,
    resumoExecutivo,
    indicadores,
    destaquesEAtencoes,
    linhasBalanco,
    linhasDre,
  } = analysis;

  const unit = auditoriaDados.moedaUnidade || 'R$ mil';
  const periodo = auditoriaDados.periodoAnterior
    ? `${auditoriaDados.periodoAtual} vs. ${auditoriaDados.periodoAnterior}`
    : auditoriaDados.periodoAtual;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Header Banner
  doc.setFillColor(15, 23, 42); // #0F172A
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('FINSIGHT CONTÁBIL AI · RELATÓRIO EXECUTIVO FUNDAMENTALISTA', margin, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(auditoriaDados.empresa, margin, 19.5, { maxWidth: contentWidth });

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const metaParts = [
    `Exercício: ${periodo}`,
    auditoriaDados.cnpj ? `CNPJ: ${auditoriaDados.cnpj}` : null,
    `Unidade: ${unit}`,
    `Dados: ${auditoriaDados.qualidadeDados}`,
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(metaParts, margin, 27);

  let y = 41;

  // KPI Strip
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Ativo Total', 'Receita Líquida', 'EBIT', 'Lucro Líquido', 'Dívida Bruta', 'Patrimônio Líq.']],
    body: [
      [
        formatMoney(saldosBalanco.ativoTotal.atual, unit),
        formatMoney(saldosDre.receitaLiquida.atual, unit),
        formatMoney(saldosDre.ebit.atual, unit),
        formatMoney(saldosDre.lucroLiquido.atual, unit),
        formatMoney(saldosBalanco.dividaOnerosaBruta.atual, unit),
        formatMoney(saldosBalanco.patrimonioLiquido.atual, unit),
      ],
    ],
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [100, 116, 139],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      textColor: [15, 23, 42],
      fontSize: 9.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    styles: { lineColor: [226, 232, 240], lineWidth: 0.25, cellPadding: 2.8 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Missing data alerts if any
  if (auditoriaDados.alertasDadosAusentes.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'plain',
      head: [['Ressalvas de Auditoria de Dados Extraídos']],
      body: auditoriaDados.alertasDadosAusentes.map((a) => [`• ${a}`]),
      headStyles: {
        fillColor: [254, 243, 199],
        textColor: [146, 64, 14],
        fontSize: 8.5,
        fontStyle: 'bold',
        cellPadding: 2.5,
      },
      bodyStyles: {
        fillColor: [255, 251, 235],
        textColor: [120, 53, 15],
        fontSize: 8,
        cellPadding: { top: 1.5, bottom: 1.5, left: 3, right: 3 },
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  // Section Helper
  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 1.8, pageWidth - margin, y + 1.8);
    y += 6.5;
  };

  // Section 1: 3-Paragraph Executive Diagnosis
  drawSectionHeading('1. Resumo Técnico Executivo');

  const paragraphs = [
    { label: '01. Saúde Operacional e Margens', text: resumoExecutivo.paragrafo1SaudeOperacional },
    { label: '02. Equilíbrio Financeiro e Endividamento', text: resumoExecutivo.paragrafo2EquilibrioFinanceiro },
    { label: '03. Veredito Gerencial e Prioridade de Ação', text: resumoExecutivo.paragrafo3VereditoGerencial },
  ];

  for (const p of paragraphs) {
    const lines = doc.splitTextToSize(p.text, contentWidth);
    const blockHeight = 5 + lines.length * 4.3 + 3;
    ensureSpace(blockHeight);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(p.label, margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    doc.text(lines, margin, y);
    y += lines.length * 4.3 + 3;
  }

  // Executive Conclusion Box
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Quadro de Conclusão Executiva', 'Síntese Gerencial']],
    body: [
      ['Situação Atual', resumoExecutivo.quadroConclusao.situacaoAtual],
      ['Principal Problema', resumoExecutivo.quadroConclusao.principalProblema],
      ['Principal Risco', resumoExecutivo.quadroConclusao.principalRisco],
      ['Prioridade de Correção', resumoExecutivo.quadroConclusao.prioridadeCorrecao],
    ],
    columnStyles: {
      0: { cellWidth: 44, fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { textColor: [51, 65, 85] },
    },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.3 },
    styles: { lineColor: [226, 232, 240], lineWidth: 0.25, cellPadding: 2.5 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Section 2: Risk Classification
  drawSectionHeading('2. Painel de Classificação de Riscos');

  const riskRows: Array<{ label: string; nivel: RiskLevel; justificativa: string }> = [
    { label: 'Liquidez', ...resumoExecutivo.classificacaoRiscos.liquidez },
    { label: 'Operacional', ...resumoExecutivo.classificacaoRiscos.operacional },
    { label: 'Patrimonial', ...resumoExecutivo.classificacaoRiscos.patrimonial },
    { label: 'Endividamento', ...resumoExecutivo.classificacaoRiscos.endividamento },
    { label: 'Rentabilidade', ...resumoExecutivo.classificacaoRiscos.rentabilidade },
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Dimensão', 'Nível', 'Justificativa Técnica']],
    body: riskRows.map((r) => [r.label, r.nivel, r.justificativa]),
    columnStyles: {
      0: { cellWidth: 32, fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { cellWidth: 24, fontStyle: 'bold', halign: 'center' },
      2: { textColor: [51, 65, 85] },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const nivel = data.cell.raw as RiskLevel;
        data.cell.styles.textColor = getRiskRgb(nivel);
      }
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontSize: 8.3 },
    bodyStyles: { fontSize: 8.2 },
    styles: { lineColor: [226, 232, 240], lineWidth: 0.25, cellPadding: 2.5 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Section 3: Fundamentalist Indicators
  drawSectionHeading('3. Indicadores Fundamentalistas & Memória de Cálculo');

  const allGroups: Array<{ title: string; items: FundamentalIndicator[] }> = [
    { title: 'Liquidez & Capital de Giro', items: indicadores.liquidezCapitalGiro },
    { title: 'Estrutura de Capital & Endividamento', items: indicadores.estruturaEndividamento },
    { title: 'Rentabilidade & Retorno', items: indicadores.rentabilidadeRetorno },
  ];

  const indicatorTableRows: string[][] = [];
  const indicatorStatuses: Array<FundamentalIndicator['status'] | null> = [];

  for (const grp of allGroups) {
    indicatorTableRows.push([grp.title, '', '', '', '']);
    indicatorStatuses.push(null);
    for (const item of grp.items) {
      indicatorTableRows.push([
        item.nome,
        formatIndicatorValue(item.valorAtual, item.unidade, unit),
        auditoriaDados.periodoAnterior
          ? formatIndicatorValue(item.valorAnterior, item.unidade, unit)
          : '—',
        item.status,
        `${item.formula}\nCálculo: ${item.substituicaoNumerica}\n${item.interpretacao}`,
      ]);
      indicatorStatuses.push(item.status);
    }
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Indicador', 'Atual', 'Anterior', 'Status', 'Memória de Cálculo & Interpretação']],
    body: indicatorTableRows,
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 22, halign: 'right', textColor: [100, 116, 139] },
      3: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
      4: { textColor: [51, 65, 85] },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const status = indicatorStatuses[data.row.index];
        if (status === null) {
          data.cell.styles.fillColor = [248, 250, 252];
          data.cell.styles.textColor = [15, 23, 42];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.column.index === 3) {
          data.cell.styles.textColor = getStatusRgb(status);
        }
      }
    },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 7.7 },
    styles: { lineColor: [226, 232, 240], lineWidth: 0.25, cellPadding: 2.2 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Section 4: Positive Highlights & Attention Points
  drawSectionHeading('4. Destaques Positivos & Pontos de Atenção');

  if (destaquesEAtencoes.destaquesPositivos.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      head: [['Alavanca de Valor (Positivo)', 'Variação AH / AV & Impacto', 'Análise']],
      body: destaquesEAtencoes.destaquesPositivos.map((d) => [
        `${d.titulo}\n(${d.contaOuIndicador})`,
        `${d.variacaoHV}\n${d.impactoFinanceiro}`,
        d.analise,
      ]),
      columnStyles: {
        0: { cellWidth: 48, fontStyle: 'bold', textColor: [5, 150, 105] },
        1: { cellWidth: 46, textColor: [15, 23, 42] },
        2: { textColor: [51, 65, 85] },
      },
      headStyles: { fillColor: [236, 253, 245], textColor: [6, 95, 70], fontSize: 8 },
      bodyStyles: { fontSize: 7.9 },
      styles: { lineColor: [209, 250, 229], lineWidth: 0.25, cellPadding: 2.4 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  if (destaquesEAtencoes.pontosAtencao.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      head: [['Ponto de Atenção / Fragilidade', 'Severidade & Variação', 'Análise & Recomendação']],
      body: destaquesEAtencoes.pontosAtencao.map((p) => [
        `${p.titulo}\n(${p.contaOuIndicador})`,
        `${p.severidade}\n${p.variacaoHV}`,
        `${p.analise}\nRecomendação: ${p.recomendacaoPratica}`,
      ]),
      columnStyles: {
        0: { cellWidth: 48, fontStyle: 'bold', textColor: [180, 83, 9] },
        1: { cellWidth: 42, fontStyle: 'bold' },
        2: { textColor: [51, 65, 85] },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 1) {
          const isCrit = String(data.cell.raw).startsWith('Crítico');
          data.cell.styles.textColor = isCrit ? [220, 38, 38] : [217, 119, 6];
        }
      },
      headStyles: { fillColor: [254, 243, 199], textColor: [146, 64, 14], fontSize: 8 },
      bodyStyles: { fontSize: 7.9 },
      styles: { lineColor: [253, 230, 138], lineWidth: 0.25, cellPadding: 2.4 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  // Section 5: Structured Statements (AH / AV)
  const renderStatementTable = (title: string, rows: StatementLineItem[]) => {
    if (!rows || rows.length === 0) return;
    drawSectionHeading(title);
    const hasPrev = Boolean(auditoriaDados.periodoAnterior);
    const head = hasPrev
      ? [['Conta Contábil', auditoriaDados.periodoAtual, 'AV %', auditoriaDados.periodoAnterior!, 'AV Ant. %', 'AH %']]
      : [['Conta Contábil', auditoriaDados.periodoAtual, 'AV %']];

    const body = rows.map((r) => {
      const baseCols = [
        r.conta,
        formatMoney(r.valorAtual, unit),
        formatPercent(r.avAtualPercent, 1),
      ];
      if (hasPrev) {
        baseCols.push(
          formatMoney(r.valorAnterior, unit),
          formatPercent(r.avAnteriorPercent, 1),
          formatPercent(r.ahPercent, 2, true)
        );
      }
      return baseCols;
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      head,
      body,
      columnStyles: hasPrev
        ? {
            0: { cellWidth: 74 },
            1: { halign: 'right' },
            2: { halign: 'right' },
            3: { halign: 'right' },
            4: { halign: 'right' },
            5: { halign: 'right' },
          }
        : {
            0: { cellWidth: 112 },
            1: { halign: 'right' },
            2: { halign: 'right' },
          },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.8 },
      bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
      styles: { lineColor: [226, 232, 240], lineWidth: 0.2, cellPadding: 2 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  };

  renderStatementTable(`5. Balanço Patrimonial — AH / AV (${unit})`, linhasBalanco);
  renderStatementTable(`6. Demonstração do Resultado (DRE) — AH / AV (${unit})`, linhasDre);

  // Page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `FinSight Contábil AI · ${auditoriaDados.empresa}`,
      margin,
      pageHeight - 8
    );
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  doc.save(`${buildSafeFileSlug(auditoriaDados.empresa, auditoriaDados.periodoAtual)}.pdf`);
}

export async function exportToPptx(analysis: FinancialAnalysisResult): Promise<void> {
  const {
    auditoriaDados,
    saldosBalanco,
    saldosDre,
    resumoExecutivo,
    indicadores,
    destaquesEAtencoes,
    linhasBalanco,
    linhasDre,
  } = analysis;

  const unit = auditoriaDados.moedaUnidade || 'R$ mil';
  const periodo = auditoriaDados.periodoAnterior
    ? `${auditoriaDados.periodoAtual} vs. ${auditoriaDados.periodoAnterior}`
    : auditoriaDados.periodoAtual;

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'FinSight Contábil AI';
  pptx.title = `${auditoriaDados.empresa} — Análise Fundamentalista`;
  pptx.subject = 'Apresentação Executiva de Demonstrações Financeiras';

  const C_DARK = '0F172A';
  const C_SLATE = '334155';
  const C_MUTED = '64748B';
  const C_BG = 'F8FAFC';
  const C_BORDER = 'E2E8F0';
  const C_WHITE = 'FFFFFF';
  const C_EMERALD = '059669';
  const C_AMBER = 'D97706';
  const C_RED = 'DC2626';

  const addSlideHeader = (
    slide: PptxGenJS.Slide,
    kicker: string,
    title: string,
    pageNum: number
  ) => {
    slide.background = { color: C_BG };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.92,
      fill: { color: C_WHITE },
      line: { color: C_BORDER, width: 0.75 },
    });
    slide.addText(kicker, {
      x: 0.55,
      y: 0.14,
      w: 9.5,
      h: 0.22,
      fontFace: 'Arial',
      fontSize: 9,
      bold: true,
      color: C_MUTED,
    });
    slide.addText(title, {
      x: 0.55,
      y: 0.36,
      w: 9.5,
      h: 0.42,
      fontFace: 'Arial',
      fontSize: 18,
      bold: true,
      color: C_DARK,
    });
    slide.addText(`${auditoriaDados.empresa}  ·  ${periodo}`, {
      x: 9.2,
      y: 0.34,
      w: 3.6,
      h: 0.3,
      align: 'right',
      fontFace: 'Arial',
      fontSize: 9.5,
      color: C_MUTED,
    });
    // Footer
    slide.addText(`FinSight Contábil AI  ·  Unidade: ${unit}`, {
      x: 0.55,
      y: 7.12,
      w: 7,
      h: 0.25,
      fontFace: 'Arial',
      fontSize: 8.5,
      color: C_MUTED,
    });
    slide.addText(`Slide ${pageNum} de 6`, {
      x: 11.2,
      y: 7.12,
      w: 1.58,
      h: 0.25,
      align: 'right',
      fontFace: 'Arial',
      fontSize: 8.5,
      color: C_MUTED,
    });
  };

  // =========================================================================
  // SLIDE 1: CAPA EXECUTIVA
  // =========================================================================
  const s1 = pptx.addSlide();
  s1.background = { color: C_DARK };

  s1.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 0.85,
    w: 0.8,
    h: 0.06,
    fill: { color: C_EMERALD },
  });

  s1.addText('FINSIGHT CONTÁBIL AI  ·  ANÁLISE FUNDAMENTALISTA', {
    x: 0.7,
    y: 1.05,
    w: 11.5,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 11,
    bold: true,
    color: '94A3B8',
  });

  s1.addText(auditoriaDados.empresa, {
    x: 0.7,
    y: 1.48,
    w: 11.8,
    h: 1.0,
    fontFace: 'Arial',
    fontSize: 32,
    bold: true,
    color: C_WHITE,
  });

  const subMeta = [
    `Exercício Analisado: ${periodo}`,
    auditoriaDados.cnpj ? `CNPJ: ${auditoriaDados.cnpj}` : null,
    `Unidade Monetária: ${unit}`,
    `Auditoria de Dados: ${auditoriaDados.qualidadeDados}`,
  ]
    .filter(Boolean)
    .join('   ·   ');

  s1.addText(subMeta, {
    x: 0.7,
    y: 2.55,
    w: 11.8,
    h: 0.35,
    fontFace: 'Arial',
    fontSize: 12,
    color: 'CBD5E1',
  });

  // 4 Headline KPI cards on Cover
  const roeInd = indicadores.rentabilidadeRetorno.find((i) => i.id === 'roe' || i.nome.toLowerCase().includes('roe'));
  const coverKpis = [
    { label: 'Ativo Total', val: formatMoney(saldosBalanco.ativoTotal.atual, unit) },
    { label: 'Receita Líquida', val: formatMoney(saldosDre.receitaLiquida.atual, unit) },
    { label: 'Lucro Líquido', val: formatMoney(saldosDre.lucroLiquido.atual, unit) },
    {
      label: 'ROE (Retorno s/ PL)',
      val: roeInd ? formatIndicatorValue(roeInd.valorAtual, roeInd.unidade, unit) : 'N/D',
    },
  ];

  coverKpis.forEach((kpi, idx) => {
    const x = 0.7 + idx * 3.02;
    s1.addShape(pptx.ShapeType.rect, {
      x,
      y: 4.15,
      w: 2.82,
      h: 1.55,
      fill: { color: '1E293B' },
      line: { color: '334155', width: 1 },
    });
    s1.addText(kpi.label, {
      x: x + 0.22,
      y: 4.35,
      w: 2.4,
      h: 0.3,
      fontFace: 'Arial',
      fontSize: 10.5,
      color: '94A3B8',
    });
    s1.addText(kpi.val, {
      x: x + 0.22,
      y: 4.78,
      w: 2.4,
      h: 0.6,
      fontFace: 'Courier New',
      fontSize: 20,
      bold: true,
      color: C_WHITE,
    });
  });

  s1.addText('Metodologia Assaf Neto · CPC 00 / CPC 26', {
    x: 0.7,
    y: 6.85,
    w: 11.8,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 10,
    color: '64748B',
  });

  // =========================================================================
  // SLIDE 2: DIAGNÓSTICO EXECUTIVO & CONCLUSÃO
  // =========================================================================
  const s2 = pptx.addSlide();
  addSlideHeader(
    s2,
    'ABA 01 · VISÃO PARA DECISÃO',
    'Resumo Técnico Executivo & Conclusão Gerencial',
    2
  );

  // Left Card: 3 Paragraphs
  s2.addShape(pptx.ShapeType.rect, {
    x: 0.55,
    y: 1.15,
    w: 7.55,
    h: 5.75,
    fill: { color: C_WHITE },
    line: { color: C_BORDER, width: 1 },
  });

  const execBlocks = [
    { title: '01. Saúde Operacional e Margens', body: resumoExecutivo.paragrafo1SaudeOperacional },
    { title: '02. Equilíbrio Financeiro e Endividamento', body: resumoExecutivo.paragrafo2EquilibrioFinanceiro },
    { title: '03. Veredito Gerencial e Prioridade de Ação', body: resumoExecutivo.paragrafo3VereditoGerencial },
  ];

  execBlocks.forEach((blk, idx) => {
    const by = 1.32 + idx * 1.82;
    s2.addText(blk.title, {
      x: 0.8,
      y: by,
      w: 7.05,
      h: 0.28,
      fontFace: 'Arial',
      fontSize: 11,
      bold: true,
      color: C_DARK,
    });
    s2.addText(blk.body, {
      x: 0.8,
      y: by + 0.28,
      w: 7.05,
      h: 1.42,
      fontFace: 'Arial',
      fontSize: 9.8,
      color: C_SLATE,
      valign: 'top',
    });
  });

  // Right Cards: Conclusion Board
  const conclusionItems = [
    { title: 'SITUAÇÃO ATUAL', text: resumoExecutivo.quadroConclusao.situacaoAtual, color: C_DARK },
    { title: 'PRINCIPAL PROBLEMA', text: resumoExecutivo.quadroConclusao.principalProblema, color: C_AMBER },
    { title: 'PRINCIPAL RISCO', text: resumoExecutivo.quadroConclusao.principalRisco, color: C_RED },
    { title: 'PRIORIDADE DE CORREÇÃO', text: resumoExecutivo.quadroConclusao.prioridadeCorrecao, color: C_EMERALD },
  ];

  conclusionItems.forEach((item, idx) => {
    const cy = 1.15 + idx * 1.47;
    s2.addShape(pptx.ShapeType.rect, {
      x: 8.35,
      y: cy,
      w: 4.43,
      h: 1.34,
      fill: { color: C_WHITE },
      line: { color: C_BORDER, width: 1 },
    });
    s2.addText(item.title, {
      x: 8.55,
      y: cy + 0.12,
      w: 4.05,
      h: 0.22,
      fontFace: 'Arial',
      fontSize: 8.5,
      bold: true,
      color: item.color,
    });
    s2.addText(item.text, {
      x: 8.55,
      y: cy + 0.36,
      w: 4.05,
      h: 0.88,
      fontFace: 'Arial',
      fontSize: 9.5,
      color: C_DARK,
      valign: 'top',
    });
  });

  // =========================================================================
  // SLIDE 3: RISCOS & LIQUIDEZ / ESTRUTURA DE CAPITAL
  // =========================================================================
  const s3 = pptx.addSlide();
  addSlideHeader(
    s3,
    'ABA 01 & 02 · SOLIDEZ FINANCEIRA',
    'Painel de Riscos, Liquidez & Estrutura de Capital',
    3
  );

  // Left: Risk Table
  s3.addText('Classificação Multidimensional de Riscos', {
    x: 0.55,
    y: 1.1,
    w: 5.7,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 12,
    bold: true,
    color: C_DARK,
  });

  const riskEntries: Array<{ dim: string; nivel: RiskLevel; just: string }> = [
    { dim: 'Liquidez', nivel: resumoExecutivo.classificacaoRiscos.liquidez.nivel, just: resumoExecutivo.classificacaoRiscos.liquidez.justificativa },
    { dim: 'Operacional', nivel: resumoExecutivo.classificacaoRiscos.operacional.nivel, just: resumoExecutivo.classificacaoRiscos.operacional.justificativa },
    { dim: 'Patrimonial', nivel: resumoExecutivo.classificacaoRiscos.patrimonial.nivel, just: resumoExecutivo.classificacaoRiscos.patrimonial.justificativa },
    { dim: 'Endividamento', nivel: resumoExecutivo.classificacaoRiscos.endividamento.nivel, just: resumoExecutivo.classificacaoRiscos.endividamento.justificativa },
    { dim: 'Rentabilidade', nivel: resumoExecutivo.classificacaoRiscos.rentabilidade.nivel, just: resumoExecutivo.classificacaoRiscos.rentabilidade.justificativa },
  ];

  const riskTableData: PptxGenJS.TableRow[] = [
    [
      { text: 'Dimensão', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Nível', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'center' } },
      { text: 'Justificativa Técnica', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
    ],
    ...riskEntries.map((r) => [
      { text: r.dim, options: { bold: true, color: C_DARK } },
      { text: r.nivel, options: { bold: true, align: 'center' as const, color: getRiskHex(r.nivel) } },
      { text: r.just, options: { color: C_SLATE } },
    ]),
  ];

  s3.addTable(riskTableData, {
    x: 0.55,
    y: 1.45,
    w: 5.75,
    colW: [1.3, 1.05, 3.4],
    fontFace: 'Arial',
    fontSize: 9,
    border: { type: 'solid', pt: 0.75, color: C_BORDER },
    fill: { color: C_WHITE },
    valign: 'middle',
    margin: [5, 6, 5, 6],
  });

  // Right: Liquidity + Structure Indicators Table
  s3.addText('Liquidez & Estrutura de Capital', {
    x: 6.55,
    y: 1.1,
    w: 6.2,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 12,
    bold: true,
    color: C_DARK,
  });

  const liqAndStruct = [
    ...indicadores.liquidezCapitalGiro,
    ...indicadores.estruturaEndividamento,
  ];

  const indTableData: PptxGenJS.TableRow[] = [
    [
      { text: 'Indicador', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Atual', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
      { text: 'Ant.', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
      { text: 'Status', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'center' } },
    ],
    ...liqAndStruct.map((ind) => [
      { text: ind.nome, options: { bold: true, color: C_DARK } },
      { text: formatIndicatorValue(ind.valorAtual, ind.unidade, unit), options: { fontFace: 'Courier New', align: 'right' as const, bold: true, color: C_DARK } },
      {
        text: auditoriaDados.periodoAnterior
          ? formatIndicatorValue(ind.valorAnterior, ind.unidade, unit)
          : '—',
        options: { fontFace: 'Courier New', align: 'right' as const, color: C_MUTED },
      },
      {
        text: ind.status,
        options: {
          bold: true,
          align: 'center' as const,
          color:
            ind.status === 'Saudável'
              ? C_EMERALD
              : ind.status === 'Atenção'
                ? C_AMBER
                : ind.status === 'Crítico'
                  ? C_RED
                  : C_MUTED,
        },
      },
    ]),
  ];

  s3.addTable(indTableData, {
    x: 6.55,
    y: 1.45,
    w: 6.23,
    colW: [2.75, 1.2, 1.15, 1.13],
    fontFace: 'Arial',
    fontSize: 8.8,
    border: { type: 'solid', pt: 0.75, color: C_BORDER },
    fill: { color: C_WHITE },
    valign: 'middle',
    margin: [4, 5, 4, 5],
  });

  // =========================================================================
  // SLIDE 4: RENTABILIDADE & MEMÓRIA DE CÁLCULO
  // =========================================================================
  const s4 = pptx.addSlide();
  addSlideHeader(
    s4,
    'ABA 02 · EFICIÊNCIA & RETORNO',
    'Indicadores de Rentabilidade & Memória Fundamentalista',
    4
  );

  const rentTable: PptxGenJS.TableRow[] = [
    [
      { text: 'Indicador', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Atual', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
      { text: 'Anterior', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
      { text: 'Status', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'center' } },
      { text: 'Fórmula & Substituição Numérica', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Interpretação', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
    ],
    ...indicadores.rentabilidadeRetorno.map((ind) => [
      { text: ind.nome, options: { bold: true, color: C_DARK } },
      { text: formatIndicatorValue(ind.valorAtual, ind.unidade, unit), options: { fontFace: 'Courier New', align: 'right' as const, bold: true, color: C_DARK } },
      {
        text: auditoriaDados.periodoAnterior
          ? formatIndicatorValue(ind.valorAnterior, ind.unidade, unit)
          : '—',
        options: { fontFace: 'Courier New', align: 'right' as const, color: C_MUTED },
      },
      {
        text: ind.status,
        options: {
          bold: true,
          align: 'center' as const,
          color:
            ind.status === 'Saudável'
              ? C_EMERALD
              : ind.status === 'Atenção'
                ? C_AMBER
                : ind.status === 'Crítico'
                  ? C_RED
                  : C_MUTED,
        },
      },
      { text: `${ind.formula}\n${ind.substituicaoNumerica}`, options: { fontSize: 8, color: C_SLATE } },
      { text: ind.interpretacao, options: { fontSize: 8.3, color: C_SLATE } },
    ]),
  ];

  s4.addTable(rentTable, {
    x: 0.55,
    y: 1.2,
    w: 12.23,
    colW: [2.1, 1.0, 1.0, 1.05, 3.68, 3.4],
    fontFace: 'Arial',
    fontSize: 8.8,
    border: { type: 'solid', pt: 0.75, color: C_BORDER },
    fill: { color: C_WHITE },
    valign: 'middle',
    margin: [6, 6, 6, 6],
  });

  // =========================================================================
  // SLIDE 5: DESTAQUES POSITIVOS & PONTOS DE ATENÇÃO
  // =========================================================================
  const s5 = pptx.addSlide();
  addSlideHeader(
    s5,
    'ABA 03 · ALAVANCAS E FRAGILIDADES',
    'Destaques Positivos & Pontos de Atenção',
    5
  );

  s5.addText('Destaques Positivos (Alavancas de Valor)', {
    x: 0.55,
    y: 1.1,
    w: 5.9,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 12,
    bold: true,
    color: C_EMERALD,
  });

  destaquesEAtencoes.destaquesPositivos.slice(0, 3).forEach((d, idx) => {
    const cy = 1.48 + idx * 1.8;
    s5.addShape(pptx.ShapeType.rect, {
      x: 0.55,
      y: cy,
      w: 5.95,
      h: 1.65,
      fill: { color: C_WHITE },
      line: { color: 'A7F3D0', width: 1 },
    });
    s5.addText(`${d.titulo}  ·  ${d.contaOuIndicador}`, {
      x: 0.75,
      y: cy + 0.12,
      w: 5.55,
      h: 0.28,
      fontFace: 'Arial',
      fontSize: 10,
      bold: true,
      color: C_DARK,
    });
    s5.addText(`${d.variacaoHV}   |   ${d.impactoFinanceiro}`, {
      x: 0.75,
      y: cy + 0.42,
      w: 5.55,
      h: 0.24,
      fontFace: 'Courier New',
      fontSize: 8.5,
      bold: true,
      color: C_EMERALD,
    });
    s5.addText(d.analise, {
      x: 0.75,
      y: cy + 0.7,
      w: 5.55,
      h: 0.85,
      fontFace: 'Arial',
      fontSize: 8.8,
      color: C_SLATE,
      valign: 'top',
    });
  });

  s5.addText('Pontos de Atenção & Recomendações', {
    x: 6.83,
    y: 1.1,
    w: 5.95,
    h: 0.3,
    fontFace: 'Arial',
    fontSize: 12,
    bold: true,
    color: C_AMBER,
  });

  destaquesEAtencoes.pontosAtencao.slice(0, 3).forEach((p, idx) => {
    const cy = 1.48 + idx * 1.8;
    const isCrit = p.severidade === 'Crítico';
    s5.addShape(pptx.ShapeType.rect, {
      x: 6.83,
      y: cy,
      w: 5.95,
      h: 1.65,
      fill: { color: C_WHITE },
      line: { color: isCrit ? 'FECACA' : 'FDE68A', width: 1 },
    });
    s5.addText(`[${p.severidade}] ${p.titulo}`, {
      x: 7.03,
      y: cy + 0.12,
      w: 5.55,
      h: 0.28,
      fontFace: 'Arial',
      fontSize: 10,
      bold: true,
      color: isCrit ? C_RED : C_DARK,
    });
    s5.addText(`${p.contaOuIndicador}   |   ${p.variacaoHV}`, {
      x: 7.03,
      y: cy + 0.42,
      w: 5.55,
      h: 0.24,
      fontFace: 'Courier New',
      fontSize: 8.3,
      bold: true,
      color: isCrit ? C_RED : C_AMBER,
    });
    s5.addText(`${p.analise}\nAção: ${p.recomendacaoPratica}`, {
      x: 7.03,
      y: cy + 0.68,
      w: 5.55,
      h: 0.9,
      fontFace: 'Arial',
      fontSize: 8.5,
      color: C_SLATE,
      valign: 'top',
    });
  });

  // =========================================================================
  // SLIDE 6: SÍNTESE CONTÁBIL (BALANÇO & DRE - AH / AV)
  // =========================================================================
  const s6 = pptx.addSlide();
  addSlideHeader(
    s6,
    'CONFERÊNCIA CONTÁBIL · AH / AV',
    `Síntese das Demonstrações Financeiras (${unit})`,
    6
  );

  const buildCompactTable = (rows: StatementLineItem[]): PptxGenJS.TableRow[] => {
    const sliced = rows.slice(0, 14);
    const hasPrev = Boolean(auditoriaDados.periodoAnterior);
    const header: PptxGenJS.TableRow = hasPrev
      ? [
          { text: 'Conta', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
          { text: auditoriaDados.periodoAtual, options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
          { text: 'AV%', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
          { text: auditoriaDados.periodoAnterior!, options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
          { text: 'AH%', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
        ]
      : [
          { text: 'Conta', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
          { text: auditoriaDados.periodoAtual, options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
          { text: 'AV%', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE, align: 'right' } },
        ];

    const bodyRows: PptxGenJS.TableRow[] = sliced.map((r) => {
      const cells: PptxGenJS.TableCell[] = [
        { text: r.conta, options: { color: C_DARK } },
        { text: formatMoney(r.valorAtual, unit), options: { fontFace: 'Courier New', align: 'right' as const, color: C_DARK } },
        { text: formatPercent(r.avAtualPercent, 1), options: { fontFace: 'Courier New', align: 'right' as const, color: C_MUTED } },
      ];
      if (hasPrev) {
        cells.push(
          { text: formatMoney(r.valorAnterior, unit), options: { fontFace: 'Courier New', align: 'right' as const, color: C_MUTED } },
          {
            text: formatPercent(r.ahPercent, 1, true),
            options: {
              fontFace: 'Courier New',
              align: 'right' as const,
              color:
                r.ahPercent === null
                  ? C_MUTED
                  : r.ahPercent > 0
                    ? C_EMERALD
                    : r.ahPercent < 0
                      ? C_RED
                      : C_MUTED,
            },
          }
        );
      }
      return cells;
    });

    return [header, ...bodyRows];
  };

  s6.addText('Balanço Patrimonial (Principais Linhas)', {
    x: 0.55,
    y: 1.08,
    w: 6.0,
    h: 0.28,
    fontFace: 'Arial',
    fontSize: 11,
    bold: true,
    color: C_DARK,
  });

  const hasPrev = Boolean(auditoriaDados.periodoAnterior);
  s6.addTable(buildCompactTable(linhasBalanco), {
    x: 0.55,
    y: 1.4,
    w: 6.05,
    colW: hasPrev ? [2.55, 1.05, 0.7, 1.05, 0.7] : [3.75, 1.35, 0.95],
    fontFace: 'Arial',
    fontSize: 7.8,
    border: { type: 'solid', pt: 0.5, color: C_BORDER },
    fill: { color: C_WHITE },
    margin: [3, 4, 3, 4],
  });

  s6.addText('Demonstração do Resultado (DRE)', {
    x: 6.78,
    y: 1.08,
    w: 6.0,
    h: 0.28,
    fontFace: 'Arial',
    fontSize: 11,
    bold: true,
    color: C_DARK,
  });

  s6.addTable(buildCompactTable(linhasDre), {
    x: 6.78,
    y: 1.4,
    w: 6.0,
    colW: hasPrev ? [2.5, 1.05, 0.7, 1.05, 0.7] : [3.7, 1.35, 0.95],
    fontFace: 'Arial',
    fontSize: 7.8,
    border: { type: 'solid', pt: 0.5, color: C_BORDER },
    fill: { color: C_WHITE },
    margin: [3, 4, 3, 4],
  });

  await pptx.writeFile({
    fileName: `${buildSafeFileSlug(auditoriaDados.empresa, auditoriaDados.periodoAtual)}.pptx`,
  });
}

export async function exportToDocx(analysis: FinancialAnalysisResult): Promise<void> {
  const {
    auditoriaDados,
    saldosBalanco,
    saldosDre,
    resumoExecutivo,
    indicadores,
    destaquesEAtencoes,
    linhasBalanco,
    linhasDre,
  } = analysis;

  const unit = auditoriaDados.moedaUnidade || 'R$ mil';
  const periodo = auditoriaDados.periodoAnterior
    ? `${auditoriaDados.periodoAtual} vs. ${auditoriaDados.periodoAnterior}`
    : auditoriaDados.periodoAtual;

  const C_DARK = '0F172A';
  const C_SLATE = '334155';
  const C_MUTED = '64748B';
  const C_BORDER = 'CBD5E1';
  const C_BG_LIGHT = 'F8FAFC';
  const C_EMERALD = '059669';
  const C_AMBER = 'D97706';
  const C_RED = 'DC2626';

  const cellBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: C_BORDER },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: C_BORDER },
    left: { style: BorderStyle.SINGLE, size: 4, color: C_BORDER },
    right: { style: BorderStyle.SINGLE, size: 4, color: C_BORDER },
  };

  const cellMargins = { top: 90, bottom: 90, left: 120, right: 120 };

  const makeHeaderCell = (
    text: string,
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT,
    fill = C_DARK
  ) =>
    new TableCell({
      borders: cellBorders,
      margins: cellMargins,
      shading: { type: ShadingType.CLEAR, fill },
      children: [
        new Paragraph({
          alignment: align,
          children: [
            new TextRun({
              text,
              bold: true,
              size: 18,
              color: 'FFFFFF',
              font: 'Calibri',
            }),
          ],
        }),
      ],
    });

  const makeCell = (
    text: string,
    opts?: {
      bold?: boolean;
      color?: string;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      fill?: string;
      size?: number;
      font?: string;
    }
  ) =>
    new TableCell({
      borders: cellBorders,
      margins: cellMargins,
      shading: opts?.fill
        ? { type: ShadingType.CLEAR, fill: opts.fill }
        : undefined,
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.LEFT,
          children: [
            new TextRun({
              text,
              bold: opts?.bold ?? false,
              size: opts?.size ?? 19,
              color: opts?.color ?? C_SLATE,
              font: opts?.font ?? 'Calibri',
            }),
          ],
        }),
      ],
    });

  const makeSectionTitle = (title: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 280, after: 120 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: C_BORDER },
      },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 24,
          color: C_DARK,
          font: 'Calibri',
        }),
      ],
    });

  const children: (Paragraph | Table)[] = [];

  // Cover Header Banner Paragraph
  children.push(
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: 'FINSIGHT CONTÁBIL AI  ·  RELATÓRIO EXECUTIVO FUNDAMENTALISTA',
          bold: true,
          size: 17,
          color: C_MUTED,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: auditoriaDados.empresa,
          bold: true,
          size: 34,
          color: C_DARK,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: [
            `Exercício: ${periodo}`,
            auditoriaDados.cnpj ? `CNPJ: ${auditoriaDados.cnpj}` : null,
            `Unidade: ${unit}`,
            `Auditoria dos dados: ${auditoriaDados.qualidadeDados}`,
          ]
            .filter(Boolean)
            .join('   ·   '),
          size: 19,
          color: C_SLATE,
          font: 'Calibri',
        }),
      ],
    })
  );

  // KPI Summary Table
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell('Ativo Total', AlignmentType.CENTER),
            makeHeaderCell('Receita Líquida', AlignmentType.CENTER),
            makeHeaderCell('EBIT', AlignmentType.CENTER),
            makeHeaderCell('Lucro Líquido', AlignmentType.CENTER),
            makeHeaderCell('Dívida Bruta', AlignmentType.CENTER),
            makeHeaderCell('Patrimônio Líq.', AlignmentType.CENTER),
          ],
        }),
        new TableRow({
          children: [
            makeCell(formatMoney(saldosBalanco.ativoTotal.atual, unit), { bold: true, color: C_DARK, align: AlignmentType.CENTER }),
            makeCell(formatMoney(saldosDre.receitaLiquida.atual, unit), { bold: true, color: C_DARK, align: AlignmentType.CENTER }),
            makeCell(formatMoney(saldosDre.ebit.atual, unit), { bold: true, color: C_DARK, align: AlignmentType.CENTER }),
            makeCell(formatMoney(saldosDre.lucroLiquido.atual, unit), {
              bold: true,
              color: (saldosDre.lucroLiquido.atual ?? 0) < 0 ? C_RED : C_EMERALD,
              align: AlignmentType.CENTER,
            }),
            makeCell(formatMoney(saldosBalanco.dividaOnerosaBruta.atual, unit), { bold: true, color: C_DARK, align: AlignmentType.CENTER }),
            makeCell(formatMoney(saldosBalanco.patrimonioLiquido.atual, unit), { bold: true, color: C_DARK, align: AlignmentType.CENTER }),
          ],
        }),
      ],
    })
  );

  // Audit Alerts if present
  if (auditoriaDados.alertasDadosAusentes.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 180, after: 60 },
        children: [
          new TextRun({
            text: 'Ressalvas de Auditoria de Dados Extraídos:',
            bold: true,
            size: 20,
            color: C_AMBER,
            font: 'Calibri',
          }),
        ],
      })
    );
    auditoriaDados.alertasDadosAusentes.forEach((alerta) => {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: `• ${alerta}`,
              size: 18,
              color: C_SLATE,
              font: 'Calibri',
            }),
          ],
        })
      );
    });
  }

  // Section 1: 3-Paragraph Executive Diagnosis
  children.push(makeSectionTitle('1. Resumo Técnico Executivo'));

  const execBlocks = [
    { label: '01. Saúde Operacional, Receita e Margens', body: resumoExecutivo.paragrafo1SaudeOperacional },
    { label: '02. Equilíbrio Financeiro, Liquidez e Endividamento', body: resumoExecutivo.paragrafo2EquilibrioFinanceiro },
    { label: '03. Veredito Gerencial e Prioridade Imediata de Ação', body: resumoExecutivo.paragrafo3VereditoGerencial },
  ];

  execBlocks.forEach((blk) => {
    children.push(
      new Paragraph({
        spacing: { before: 120, after: 50 },
        children: [
          new TextRun({
            text: blk.label,
            bold: true,
            size: 21,
            color: C_DARK,
            font: 'Calibri',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: blk.body,
            size: 20,
            color: C_SLATE,
            font: 'Calibri',
          }),
        ],
      })
    );
  });

  // Conclusion Board Table
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell('Quadro de Conclusão Executiva'),
            makeHeaderCell('Síntese Gerencial'),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Situação Atual', { bold: true, color: C_DARK, fill: C_BG_LIGHT }),
            makeCell(resumoExecutivo.quadroConclusao.situacaoAtual),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Principal Problema', { bold: true, color: C_AMBER, fill: C_BG_LIGHT }),
            makeCell(resumoExecutivo.quadroConclusao.principalProblema),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Principal Risco', { bold: true, color: C_RED, fill: C_BG_LIGHT }),
            makeCell(resumoExecutivo.quadroConclusao.principalRisco),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Prioridade de Correção', { bold: true, color: C_EMERALD, fill: C_BG_LIGHT }),
            makeCell(resumoExecutivo.quadroConclusao.prioridadeCorrecao),
          ],
        }),
      ],
    })
  );

  // Section 2: Risk Classification
  children.push(makeSectionTitle('2. Painel de Classificação de Riscos'));

  const riskRows: Array<{ label: string; nivel: RiskLevel; justificativa: string }> = [
    { label: 'Liquidez', ...resumoExecutivo.classificacaoRiscos.liquidez },
    { label: 'Operacional', ...resumoExecutivo.classificacaoRiscos.operacional },
    { label: 'Patrimonial', ...resumoExecutivo.classificacaoRiscos.patrimonial },
    { label: 'Endividamento', ...resumoExecutivo.classificacaoRiscos.endividamento },
    { label: 'Rentabilidade', ...resumoExecutivo.classificacaoRiscos.rentabilidade },
  ];

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeHeaderCell('Dimensão'),
            makeHeaderCell('Nível', AlignmentType.CENTER),
            makeHeaderCell('Justificativa Técnica'),
          ],
        }),
        ...riskRows.map(
          (r) =>
            new TableRow({
              children: [
                makeCell(r.label, { bold: true, color: C_DARK }),
                makeCell(r.nivel, { bold: true, color: getRiskHex(r.nivel), align: AlignmentType.CENTER }),
                makeCell(r.justificativa),
              ],
            })
        ),
      ],
    })
  );

  // Section 3: Fundamentalist Indicators
  children.push(makeSectionTitle('3. Indicadores Fundamentalistas & Memória de Cálculo'));

  const indicatorGroups: Array<{ title: string; items: FundamentalIndicator[] }> = [
    { title: 'Liquidez & Capital de Giro', items: indicadores.liquidezCapitalGiro },
    { title: 'Estrutura de Capital & Endividamento', items: indicadores.estruturaEndividamento },
    { title: 'Rentabilidade & Retorno', items: indicadores.rentabilidadeRetorno },
  ];

  const indicatorDocRows: TableRow[] = [
    new TableRow({
      children: [
        makeHeaderCell('Indicador'),
        makeHeaderCell('Atual', AlignmentType.RIGHT),
        makeHeaderCell('Anterior', AlignmentType.RIGHT),
        makeHeaderCell('Status', AlignmentType.CENTER),
        makeHeaderCell('Fórmula, Substituição & Interpretação'),
      ],
    }),
  ];

  for (const grp of indicatorGroups) {
    indicatorDocRows.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 5,
            borders: cellBorders,
            margins: cellMargins,
            shading: { type: ShadingType.CLEAR, fill: C_BG_LIGHT },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: grp.title,
                    bold: true,
                    size: 19,
                    color: C_DARK,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );

    for (const ind of grp.items) {
      const statusHex =
        ind.status === 'Saudável'
          ? C_EMERALD
          : ind.status === 'Atenção'
            ? C_AMBER
            : ind.status === 'Crítico'
              ? C_RED
              : C_MUTED;

      indicatorDocRows.push(
        new TableRow({
          children: [
            makeCell(ind.nome, { bold: true, color: C_DARK }),
            makeCell(formatIndicatorValue(ind.valorAtual, ind.unidade, unit), {
              bold: true,
              color: C_DARK,
              align: AlignmentType.RIGHT,
              font: 'Consolas',
            }),
            makeCell(
              auditoriaDados.periodoAnterior
                ? formatIndicatorValue(ind.valorAnterior, ind.unidade, unit)
                : '—',
              { color: C_MUTED, align: AlignmentType.RIGHT, font: 'Consolas' }
            ),
            makeCell(ind.status, { bold: true, color: statusHex, align: AlignmentType.CENTER }),
            new TableCell({
              borders: cellBorders,
              margins: cellMargins,
              children: [
                new Paragraph({
                  spacing: { after: 30 },
                  children: [
                    new TextRun({ text: 'Fórmula: ', bold: true, size: 17, color: C_DARK, font: 'Calibri' }),
                    new TextRun({ text: ind.formula, size: 17, color: C_SLATE, font: 'Calibri' }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 30 },
                  children: [
                    new TextRun({ text: 'Cálculo: ', bold: true, size: 17, color: C_DARK, font: 'Calibri' }),
                    new TextRun({ text: ind.substituicaoNumerica, size: 17, color: C_DARK, font: 'Consolas' }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: ind.interpretacao, size: 17, color: C_SLATE, font: 'Calibri' }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    }
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: indicatorDocRows,
    })
  );

  // Section 4: Positive Highlights & Attention Points
  children.push(makeSectionTitle('4. Destaques Positivos & Pontos de Atenção'));

  if (destaquesEAtencoes.destaquesPositivos.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 60 },
        children: [
          new TextRun({
            text: 'Destaques Positivos (Alavancas de Valor)',
            bold: true,
            size: 21,
            color: C_EMERALD,
            font: 'Calibri',
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Alavanca / Conta', AlignmentType.LEFT, C_EMERALD),
              makeHeaderCell('Variação AH / AV & Impacto', AlignmentType.LEFT, C_EMERALD),
              makeHeaderCell('Análise', AlignmentType.LEFT, C_EMERALD),
            ],
          }),
          ...destaquesEAtencoes.destaquesPositivos.map(
            (d) =>
              new TableRow({
                children: [
                  makeCell(`${d.titulo} (${d.contaOuIndicador})`, { bold: true, color: C_DARK }),
                  makeCell(`${d.variacaoHV}\n${d.impactoFinanceiro}`, { color: C_EMERALD, bold: true }),
                  makeCell(d.analise),
                ],
              })
          ),
        ],
      })
    );
  }

  if (destaquesEAtencoes.pontosAtencao.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 180, after: 60 },
        children: [
          new TextRun({
            text: 'Pontos de Atenção & Fragilidades',
            bold: true,
            size: 21,
            color: C_AMBER,
            font: 'Calibri',
          }),
        ],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeHeaderCell('Fragilidade / Conta', AlignmentType.LEFT, C_AMBER),
              makeHeaderCell('Severidade & Variação', AlignmentType.LEFT, C_AMBER),
              makeHeaderCell('Análise & Recomendação Prática', AlignmentType.LEFT, C_AMBER),
            ],
          }),
          ...destaquesEAtencoes.pontosAtencao.map(
            (p) =>
              new TableRow({
                children: [
                  makeCell(`${p.titulo} (${p.contaOuIndicador})`, { bold: true, color: C_DARK }),
                  makeCell(`${p.severidade}\n${p.variacaoHV}`, {
                    bold: true,
                    color: p.severidade === 'Crítico' ? C_RED : C_AMBER,
                  }),
                  makeCell(`${p.analise}\nRecomendação: ${p.recomendacaoPratica}`),
                ],
              })
          ),
        ],
      })
    );
  }

  // Section 5 & 6: Structured Statements (AH / AV)
  const buildStatementDocxTable = (title: string, rows: StatementLineItem[]) => {
    if (!rows || rows.length === 0) return;
    children.push(makeSectionTitle(title));
    const hasPrev = Boolean(auditoriaDados.periodoAnterior);

    const headerCells = [
      makeHeaderCell('Conta Contábil'),
      makeHeaderCell(auditoriaDados.periodoAtual, AlignmentType.RIGHT),
      makeHeaderCell('AV %', AlignmentType.RIGHT),
    ];
    if (hasPrev) {
      headerCells.push(
        makeHeaderCell(auditoriaDados.periodoAnterior!, AlignmentType.RIGHT),
        makeHeaderCell('AV Ant. %', AlignmentType.RIGHT),
        makeHeaderCell('AH %', AlignmentType.RIGHT)
      );
    }

    const dataRows = rows.map((r) => {
      const isTotal =
        r.grupo === 'Totais' ||
        r.conta.toLowerCase().includes('total') ||
        r.conta.toLowerCase().includes('lucro líquido') ||
        r.conta.toLowerCase().includes('lucro bruto') ||
        r.conta.toLowerCase().includes('ebit');
      const fill = isTotal ? C_BG_LIGHT : undefined;

      const rowCells = [
        makeCell(r.conta, { bold: isTotal, color: C_DARK, fill, size: 17 }),
        makeCell(formatMoney(r.valorAtual, unit), {
          bold: isTotal,
          color: C_DARK,
          align: AlignmentType.RIGHT,
          fill,
          size: 17,
          font: 'Consolas',
        }),
        makeCell(formatPercent(r.avAtualPercent, 1), {
          color: C_MUTED,
          align: AlignmentType.RIGHT,
          fill,
          size: 17,
          font: 'Consolas',
        }),
      ];

      if (hasPrev) {
        const ahColor =
          r.ahPercent === null
            ? C_MUTED
            : r.ahPercent > 0
              ? C_EMERALD
              : r.ahPercent < 0
                ? C_RED
                : C_MUTED;
        rowCells.push(
          makeCell(formatMoney(r.valorAnterior, unit), {
            color: C_SLATE,
            align: AlignmentType.RIGHT,
            fill,
            size: 17,
            font: 'Consolas',
          }),
          makeCell(formatPercent(r.avAnteriorPercent, 1), {
            color: C_MUTED,
            align: AlignmentType.RIGHT,
            fill,
            size: 17,
            font: 'Consolas',
          }),
          makeCell(formatPercent(r.ahPercent, 2, true), {
            bold: isTotal,
            color: ahColor,
            align: AlignmentType.RIGHT,
            fill,
            size: 17,
            font: 'Consolas',
          })
        );
      }

      return new TableRow({ children: rowCells });
    });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [new TableRow({ children: headerCells }), ...dataRows],
      })
    );
  };

  buildStatementDocxTable(`5. Balanço Patrimonial — AH / AV (${unit})`, linhasBalanco);
  buildStatementDocxTable(`6. Demonstração do Resultado (DRE) — AH / AV (${unit})`, linhasDre);

  const doc = new Document({
    creator: 'FinSight Contábil AI',
    title: `${auditoriaDados.empresa} — Análise Fundamentalista`,
    description: 'Relatório Executivo de Análise Fundamentalista de Demonstrações Financeiras',
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, bottom: 900, left: 900, right: 900 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `FinSight Contábil AI  ·  ${auditoriaDados.empresa}`,
                    size: 16,
                    color: C_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'Página ',
                    size: 16,
                    color: C_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: C_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' de ',
                    size: 16,
                    color: C_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: C_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${buildSafeFileSlug(auditoriaDados.empresa, auditoriaDados.periodoAtual)}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

