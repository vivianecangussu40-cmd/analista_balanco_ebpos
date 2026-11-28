import type {
  AhAvLineItem,
  BalanceSheetSnapshot,
  DreSnapshot,
  FundamentalIndicator,
  IndicatorStatus,
} from '../src/types/financial.ts';

function fmtBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtNum(value: number, decimals = 2): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function round(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function isNum(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function safeDiv(num: number | null | undefined, den: number | null | undefined): number | null {
  if (!isNum(num) || !isNum(den) || den === 0) return null;
  return num / den;
}

function calcAh(atual: number | null, anterior: number | null): number | null {
  if (!isNum(atual) || !isNum(anterior) || anterior === 0) return null;
  return round(((atual - anterior) / Math.abs(anterior)) * 100, 1);
}

function calcAv(valor: number | null, base: number | null): number | null {
  if (!isNum(valor) || !isNum(base) || base === 0) return null;
  return round((valor / base) * 100, 1);
}

export function normalizeBalanceSheet(
  raw: BalanceSheetSnapshot | null | undefined
): BalanceSheetSnapshot | null {
  if (!raw) return null;

  const ac = isNum(raw.ativoCirculante) ? raw.ativoCirculante : null;
  const anc = isNum(raw.ativoNaoCirculante) ? raw.ativoNaoCirculante : null;
  const pc = isNum(raw.passivoCirculante) ? raw.passivoCirculante : null;
  const pnc = isNum(raw.passivoNaoCirculante) ? raw.passivoNaoCirculante : null;
  const pl = isNum(raw.patrimonioLiquido) ? raw.patrimonioLiquido : null;

  const ativoTotal = isNum(raw.ativoTotal)
    ? raw.ativoTotal
    : isNum(ac) && isNum(anc)
    ? ac + anc
    : null;

  let passivoTotal = isNum(raw.passivoTotal) ? raw.passivoTotal : null;
  if (passivoTotal === null && isNum(pc) && isNum(pnc)) {
    passivoTotal = pc + pnc;
  } else if (passivoTotal === null && isNum(ativoTotal) && isNum(pl)) {
    passivoTotal = ativoTotal - pl;
  }
  // Guard against models accidentally putting Passivo + PL in passivoTotal
  if (
    isNum(passivoTotal) &&
    isNum(ativoTotal) &&
    isNum(pl) &&
    Math.abs(passivoTotal - ativoTotal) < Math.max(1, ativoTotal * 0.001) &&
    isNum(pc)
  ) {
    passivoTotal = isNum(pnc) ? pc + pnc : ativoTotal - pl;
  }

  return {
    ativoTotal,
    ativoCirculante: ac,
    disponivel: isNum(raw.disponivel) ? raw.disponivel : null,
    clientes: isNum(raw.clientes) ? raw.clientes : null,
    estoques: isNum(raw.estoques) ? raw.estoques : null,
    ativoNaoCirculante: anc,
    imobilizado: isNum(raw.imobilizado) ? raw.imobilizado : null,
    passivoTotal,
    passivoCirculante: pc,
    passivoNaoCirculante: pnc,
    dividaOnerosaBruta: isNum(raw.dividaOnerosaBruta) ? Math.abs(raw.dividaOnerosaBruta) : null,
    patrimonioLiquido: pl,
  };
}

export function normalizeDre(raw: DreSnapshot | null | undefined): DreSnapshot | null {
  if (!raw) return null;

  const receitaBruta = isNum(raw.receitaBruta) ? raw.receitaBruta : null;
  const deducoesReceita = isNum(raw.deducoesReceita) ? Math.abs(raw.deducoesReceita) : null;
  const receitaLiquida = isNum(raw.receitaLiquida)
    ? raw.receitaLiquida
    : isNum(receitaBruta) && isNum(deducoesReceita)
    ? receitaBruta - deducoesReceita
    : null;

  const custosCmv = isNum(raw.custosCmv) ? Math.abs(raw.custosCmv) : null;
  const lucroBruto = isNum(raw.lucroBruto)
    ? raw.lucroBruto
    : isNum(receitaLiquida) && isNum(custosCmv)
    ? receitaLiquida - custosCmv
    : null;

  const despesasOperacionais = isNum(raw.despesasOperacionais)
    ? Math.abs(raw.despesasOperacionais)
    : null;

  const ebit = isNum(raw.ebit)
    ? raw.ebit
    : isNum(lucroBruto) && isNum(despesasOperacionais)
    ? lucroBruto - despesasOperacionais
    : null;

  const resultadoFinanceiro = isNum(raw.resultadoFinanceiro) ? raw.resultadoFinanceiro : null;
  const despesaFinanceira = isNum(raw.despesaFinanceira)
    ? Math.abs(raw.despesaFinanceira)
    : isNum(resultadoFinanceiro) && resultadoFinanceiro < 0
    ? Math.abs(resultadoFinanceiro)
    : null;

  const resultadoAntesIr = isNum(raw.resultadoAntesIr)
    ? raw.resultadoAntesIr
    : isNum(ebit) && isNum(resultadoFinanceiro)
    ? ebit + resultadoFinanceiro
    : null;

  const lucroLiquido = isNum(raw.lucroLiquido) ? raw.lucroLiquido : null;

  return {
    receitaBruta,
    deducoesReceita,
    receitaLiquida,
    custosCmv,
    lucroBruto,
    despesasOperacionais,
    ebit,
    resultadoFinanceiro,
    despesaFinanceira,
    resultadoAntesIr,
    lucroLiquido,
  };
}

export function buildHorizontalVerticalTable(
  bAtual: BalanceSheetSnapshot,
  bAnt: BalanceSheetSnapshot | null,
  dAtual: DreSnapshot,
  dAnt: DreSnapshot | null
): AhAvLineItem[] {
  const rows: AhAvLineItem[] = [];

  const balancoDefs: Array<{ key: keyof BalanceSheetSnapshot; label: string }> = [
    { key: 'ativoTotal', label: 'Ativo Total' },
    { key: 'ativoCirculante', label: 'Ativo Circulante (AC)' },
    { key: 'disponivel', label: 'Caixa e Equivalentes (Disponível)' },
    { key: 'clientes', label: 'Contas a Receber de Clientes' },
    { key: 'estoques', label: 'Estoques' },
    { key: 'ativoNaoCirculante', label: 'Ativo Não Circulante (ANC)' },
    { key: 'imobilizado', label: 'Imobilizado Líquido' },
    { key: 'passivoCirculante', label: 'Passivo Circulante (PC)' },
    { key: 'passivoNaoCirculante', label: 'Passivo Não Circulante (PNC)' },
    { key: 'passivoTotal', label: 'Passivo Total Exigível (PC + PNC)' },
    { key: 'dividaOnerosaBruta', label: 'Dívida Onerosa Bruta' },
    { key: 'patrimonioLiquido', label: 'Patrimônio Líquido (PL)' },
  ];

  for (const def of balancoDefs) {
    const valAtual = bAtual[def.key];
    const valAnt = bAnt ? bAnt[def.key] : null;
    if (valAtual === null && valAnt === null) continue;
    rows.push({
      demonstrativo: 'Balanço',
      conta: def.label,
      valorAnterior: valAnt,
      valorAtual: valAtual,
      variacaoHorizontalPct: calcAh(valAtual, valAnt),
      analiseVerticalAtualPct: calcAv(valAtual, bAtual.ativoTotal),
      analiseVerticalAnteriorPct: bAnt ? calcAv(valAnt, bAnt.ativoTotal) : null,
    });
  }

  const dreDefs: Array<{ key: keyof DreSnapshot; label: string }> = [
    { key: 'receitaBruta', label: 'Receita Operacional Bruta' },
    { key: 'deducoesReceita', label: 'Deduções da Receita' },
    { key: 'receitaLiquida', label: 'Receita Operacional Líquida' },
    { key: 'custosCmv', label: 'Custos / CMV / CPV' },
    { key: 'lucroBruto', label: 'Lucro Bruto' },
    { key: 'despesasOperacionais', label: 'Despesas Operacionais' },
    { key: 'ebit', label: 'Resultado Operacional (EBIT)' },
    { key: 'despesaFinanceira', label: 'Despesas Financeiras' },
    { key: 'resultadoFinanceiro', label: 'Resultado Financeiro Líquido' },
    { key: 'resultadoAntesIr', label: 'Resultado Antes do IR (LAIR)' },
    { key: 'lucroLiquido', label: 'Lucro Líquido do Exercício' },
  ];

  for (const def of dreDefs) {
    const valAtual = dAtual[def.key];
    const valAnt = dAnt ? dAnt[def.key] : null;
    if (valAtual === null && valAnt === null) continue;
    rows.push({
      demonstrativo: 'DRE',
      conta: def.label,
      valorAnterior: valAnt,
      valorAtual: valAtual,
      variacaoHorizontalPct: calcAh(valAtual, valAnt),
      analiseVerticalAtualPct: calcAv(valAtual, dAtual.receitaLiquida),
      analiseVerticalAnteriorPct: dAnt ? calcAv(valAnt, dAnt.receitaLiquida) : null,
    });
  }

  return rows;
}

export function computeFundamentalIndicators(
  b: BalanceSheetSnapshot,
  bAnt: BalanceSheetSnapshot | null,
  d: DreSnapshot,
  dAnt: DreSnapshot | null
): {
  liquidez: FundamentalIndicator[];
  estruturaCapital: FundamentalIndicator[];
  rentabilidade: FundamentalIndicator[];
} {
  // === 1. LIQUIDEZ & CAPITAL DE GIRO ===
  const lcVal = safeDiv(b.ativoCirculante, b.passivoCirculante);
  const lcPrev = bAnt ? safeDiv(bAnt.ativoCirculante, bAnt.passivoCirculante) : null;
  const lcStatus: IndicatorStatus =
    lcVal === null ? 'Indisponível' : lcVal >= 1.5 ? 'Saudável' : lcVal >= 1.0 ? 'Atenção' : 'Crítico';

  const lsNum =
    isNum(b.ativoCirculante) && isNum(b.estoques)
      ? b.ativoCirculante - b.estoques
      : null;
  const lsVal = safeDiv(lsNum, b.passivoCirculante);
  const lsPrev =
    bAnt && isNum(bAnt.ativoCirculante) && isNum(bAnt.estoques)
      ? safeDiv(bAnt.ativoCirculante - bAnt.estoques, bAnt.passivoCirculante)
      : null;
  const lsStatus: IndicatorStatus =
    lsVal === null ? 'Indisponível' : lsVal >= 1.0 ? 'Saudável' : lsVal >= 0.7 ? 'Atenção' : 'Crítico';

  const liVal = safeDiv(b.disponivel, b.passivoCirculante);
  const liPrev = bAnt ? safeDiv(bAnt.disponivel, bAnt.passivoCirculante) : null;
  const liStatus: IndicatorStatus =
    liVal === null ? 'Indisponível' : liVal >= 0.3 ? 'Saudável' : liVal >= 0.15 ? 'Atenção' : 'Crítico';

  const cglVal =
    isNum(b.ativoCirculante) && isNum(b.passivoCirculante)
      ? b.ativoCirculante - b.passivoCirculante
      : null;
  const cglPrev =
    bAnt && isNum(bAnt.ativoCirculante) && isNum(bAnt.passivoCirculante)
      ? bAnt.ativoCirculante - bAnt.passivoCirculante
      : null;
  const cglStatus: IndicatorStatus =
    cglVal === null ? 'Indisponível' : cglVal > 0 ? 'Saudável' : cglVal === 0 ? 'Atenção' : 'Crítico';

  const liquidez: FundamentalIndicator[] = [
    {
      id: 'liquidez-corrente',
      nome: 'Liquidez Corrente',
      categoria: 'Liquidez',
      valor: lcVal !== null ? round(lcVal, 2) : null,
      unidade: 'x',
      valorAnterior: lcPrev !== null ? round(lcPrev, 2) : null,
      status: lcStatus,
      interpretacao:
        lcVal === null
          ? 'Ativo ou Passivo Circulante ausente no demonstrativo para cálculo.'
          : lcVal >= 1.5
          ? `Para cada R$ 1,00 de dívida de curto prazo, a empresa dispõe de R$ ${fmtNum(lcVal)} em ativos circulantes.`
          : lcVal >= 1.0
          ? `Folga de curto prazo estreita (R$ ${fmtNum(lcVal)} por real devido), exigindo gestão disciplinada do ciclo de caixa.`
          : `Ativo Circulante inferior às obrigações de curto prazo (${fmtNum(lcVal)}x), sinalizando pressão imediata de liquidez.`,
      formula: 'Ativo Circulante / Passivo Circulante',
      substituicaoNumerica:
        lcVal !== null && isNum(b.ativoCirculante) && isNum(b.passivoCirculante)
          ? `${fmtBRL(b.ativoCirculante)} / ${fmtBRL(b.passivoCirculante)} = ${fmtNum(lcVal)}x`
          : 'Dados insuficientes no balanço para substituição.',
      referencia: 'Saudável ≥ 1,50x · Atenção 1,00x–1,49x · Crítico < 1,00x (Assaf Neto)',
    },
    {
      id: 'liquidez-seca',
      nome: 'Liquidez Seca',
      categoria: 'Liquidez',
      valor: lsVal !== null ? round(lsVal, 2) : null,
      unidade: 'x',
      valorAnterior: lsPrev !== null ? round(lsPrev, 2) : null,
      status: lsStatus,
      interpretacao:
        lsVal === null
          ? 'Conta de Estoques ou circulantes não discriminada para apuração da liquidez seca.'
          : lsVal >= 1.0
          ? `Mesmo excluindo estoques, a empresa cobre integralmente seus compromissos de curto prazo (${fmtNum(lsVal)}x).`
          : lsVal >= 0.7
          ? `Sem os estoques, a cobertura imediata recua para ${fmtNum(lsVal)}x, criando dependência do giro de vendas.`
          : `Forte dependência da liquidação de estoques para honrar passivos circulantes (${fmtNum(lsVal)}x).`,
      formula: '(Ativo Circulante - Estoques) / Passivo Circulante',
      substituicaoNumerica:
        lsVal !== null && isNum(b.ativoCirculante) && isNum(b.estoques) && isNum(b.passivoCirculante)
          ? `(${fmtBRL(b.ativoCirculante)} - ${fmtBRL(b.estoques)}) / ${fmtBRL(b.passivoCirculante)} = ${fmtNum(lsVal)}x`
          : 'Conta de Estoques, AC ou PC ausente no demonstrativo.',
      referencia: 'Saudável ≥ 1,00x · Atenção 0,70x–0,99x · Crítico < 0,70x',
    },
    {
      id: 'liquidez-imediata',
      nome: 'Liquidez Imediata',
      categoria: 'Liquidez',
      valor: liVal !== null ? round(liVal, 2) : null,
      unidade: 'x',
      valorAnterior: liPrev !== null ? round(liPrev, 2) : null,
      status: liStatus,
      interpretacao:
        liVal === null
          ? 'Saldo de Caixa e Equivalentes (Disponível) não identificado no balanço.'
          : liVal >= 0.3
          ? `Reserva de caixa pronta cobre ${fmtNum(liVal * 100, 1)}% das obrigações de curto prazo com conforto.`
          : liVal >= 0.15
          ? `Disponibilidades cobrem ${fmtNum(liVal * 100, 1)}% do passivo circulante, exigindo atenção a vencimentos concentrados.`
          : `Colchão de caixa reduzido (${fmtNum(liVal * 100, 1)}% do PC), elevando vulnerabilidade a atrasos de recebimento.`,
      formula: 'Disponível (Caixa e Equivalentes) / Passivo Circulante',
      substituicaoNumerica:
        liVal !== null && isNum(b.disponivel) && isNum(b.passivoCirculante)
          ? `${fmtBRL(b.disponivel)} / ${fmtBRL(b.passivoCirculante)} = ${fmtNum(liVal)}x`
          : 'Conta Disponível ou Passivo Circulante ausente.',
      referencia: 'Saudável ≥ 0,30x · Atenção 0,15x–0,29x · Crítico < 0,15x',
    },
    {
      id: 'capital-giro-liquido',
      nome: 'Capital de Giro Líquido',
      categoria: 'Liquidez',
      valor: cglVal !== null ? round(cglVal, 0) : null,
      unidade: 'R$',
      valorAnterior: cglPrev !== null ? round(cglPrev, 0) : null,
      status: cglStatus,
      interpretacao:
        cglVal === null
          ? 'Ativo ou Passivo Circulante ausente para cálculo do capital de giro líquido.'
          : cglVal > 0
          ? `Folga financeira positiva de ${fmtBRL(cglVal)} financiando o ciclo operacional com recursos de longo prazo.`
          : `Capital de giro líquido negativo (${fmtBRL(cglVal)}), indicando que dívidas de curto prazo financiam ativos permanentes.`,
      formula: 'Ativo Circulante - Passivo Circulante',
      substituicaoNumerica:
        cglVal !== null && isNum(b.ativoCirculante) && isNum(b.passivoCirculante)
          ? `${fmtBRL(b.ativoCirculante)} - ${fmtBRL(b.passivoCirculante)} = ${fmtBRL(cglVal)}`
          : 'Dados insuficientes para cálculo do CGL.',
      referencia: 'Positivo (> R$ 0) indica folga operacional de curto prazo (Modelo Fleuriet)',
    },
  ];

  // === 2. ESTRUTURA DE CAPITAL & ENDIVIDAMENTO ===
  const egRaw = safeDiv(b.passivoTotal, b.ativoTotal);
  const egVal = egRaw !== null ? round(egRaw * 100, 1) : null;
  const egPrevRaw = bAnt ? safeDiv(bAnt.passivoTotal, bAnt.ativoTotal) : null;
  const egPrev = egPrevRaw !== null ? round(egPrevRaw * 100, 1) : null;
  const egStatus: IndicatorStatus =
    egVal === null ? 'Indisponível' : egVal <= 55 ? 'Saudável' : egVal <= 70 ? 'Atenção' : 'Crítico';

  const pctRaw = safeDiv(b.passivoTotal, b.patrimonioLiquido);
  const pctVal = pctRaw !== null ? round(pctRaw * 100, 1) : null;
  const pctPrevRaw = bAnt ? safeDiv(bAnt.passivoTotal, bAnt.patrimonioLiquido) : null;
  const pctPrev = pctPrevRaw !== null ? round(pctPrevRaw * 100, 1) : null;
  const pctStatus: IndicatorStatus =
    pctVal === null
      ? 'Indisponível'
      : (b.patrimonioLiquido ?? 0) <= 0
      ? 'Crítico'
      : pctVal <= 120
      ? 'Saudável'
      : pctVal <= 200
      ? 'Atenção'
      : 'Crítico';

  const iplRaw = safeDiv(b.imobilizado, b.patrimonioLiquido);
  const iplVal = iplRaw !== null ? round(iplRaw * 100, 1) : null;
  const iplPrevRaw = bAnt ? safeDiv(bAnt.imobilizado, bAnt.patrimonioLiquido) : null;
  const iplPrev = iplPrevRaw !== null ? round(iplPrevRaw * 100, 1) : null;
  const iplStatus: IndicatorStatus =
    iplVal === null
      ? 'Indisponível'
      : (b.patrimonioLiquido ?? 0) <= 0
      ? 'Crítico'
      : iplVal <= 100
      ? 'Saudável'
      : iplVal <= 130
      ? 'Atenção'
      : 'Crítico';

  const ceRaw = safeDiv(b.passivoCirculante, b.passivoTotal);
  const ceVal = ceRaw !== null ? round(ceRaw * 100, 1) : null;
  const cePrevRaw = bAnt ? safeDiv(bAnt.passivoCirculante, bAnt.passivoTotal) : null;
  const cePrev = cePrevRaw !== null ? round(cePrevRaw * 100, 1) : null;
  const ceStatus: IndicatorStatus =
    ceVal === null ? 'Indisponível' : ceVal <= 50 ? 'Saudável' : ceVal <= 65 ? 'Atenção' : 'Crítico';

  const estruturaCapital: FundamentalIndicator[] = [
    {
      id: 'endividamento-geral',
      nome: 'Endividamento Geral',
      categoria: 'Estrutura',
      valor: egVal,
      unidade: '%',
      valorAnterior: egPrev,
      status: egStatus,
      interpretacao:
        egVal === null
          ? 'Passivo Total ou Ativo Total ausente para apuração.'
          : egVal <= 55
          ? `Estrutura equilibrada: ${fmtNum(egVal, 1)}% dos ativos são financiados por capital de terceiros.`
          : egVal <= 70
          ? `Alavancagem moderada-elevada (${fmtNum(egVal, 1)}% dos ativos com terceiros), demandando atenção ao custo da dívida.`
          : `Forte dependência de terceiros (${fmtNum(egVal, 1)}% do Ativo Total), reduzindo a margem de segurança patrimonial.`,
      formula: '(Passivo Total Exigível / Ativo Total) × 100',
      substituicaoNumerica:
        egVal !== null && isNum(b.passivoTotal) && isNum(b.ativoTotal)
          ? `(${fmtBRL(b.passivoTotal)} / ${fmtBRL(b.ativoTotal)}) × 100 = ${fmtNum(egVal, 1)}%`
          : 'Dados insuficientes para cálculo do Endividamento Geral.',
      referencia: 'Saudável ≤ 55% · Atenção 55%–70% · Crítico > 70%',
    },
    {
      id: 'participacao-capital-terceiros',
      nome: 'Participação de Capital de Terceiros',
      categoria: 'Estrutura',
      valor: pctVal,
      unidade: '%',
      valorAnterior: pctPrev,
      status: pctStatus,
      interpretacao:
        pctVal === null
          ? 'Passivo Total ou Patrimônio Líquido indisponível para o cálculo.'
          : pctVal <= 120
          ? `Equilíbrio adequado entre dívidas e capital próprio (${fmtNum(pctVal, 1)}% sobre o PL).`
          : pctVal <= 200
          ? `Obrigações superam o Patrimônio Líquido (${fmtNum(pctVal, 1)}%), ampliando sensibilidade a juros altos.`
          : `Alavancagem crítica: capital de terceiros representa ${fmtNum(pctVal, 1)}% do Patrimônio Líquido.`,
      formula: '(Passivo Total Exigível / Patrimônio Líquido) × 100',
      substituicaoNumerica:
        pctVal !== null && isNum(b.passivoTotal) && isNum(b.patrimonioLiquido)
          ? `(${fmtBRL(b.passivoTotal)} / ${fmtBRL(b.patrimonioLiquido)}) × 100 = ${fmtNum(pctVal, 1)}%`
          : 'Dados insuficientes para cálculo da PCT.',
      referencia: 'Saudável ≤ 120% · Atenção 120%–200% · Crítico > 200%',
    },
    {
      id: 'imobilizacao-pl',
      nome: 'Imobilização do Patrimônio Líquido',
      categoria: 'Estrutura',
      valor: iplVal,
      unidade: '%',
      valorAnterior: iplPrev,
      status: iplStatus,
      interpretacao:
        iplVal === null
          ? 'Imobilizado ou Patrimônio Líquido ausente no demonstrativo.'
          : iplVal <= 100
          ? `Capital próprio financia integralmente o imobilizado (${fmtNum(iplVal, 1)}%), deixando sobra para o giro.`
          : iplVal <= 130
          ? `Imobilizado excede o PL (${fmtNum(iplVal, 1)}%), exigindo recursos de longo prazo para sustentar a estrutura fixa.`
          : `Alta imobilização (${fmtNum(iplVal, 1)}% do PL), pressionando endividamento e reduzindo flexibilidade financeira.`,
      formula: '(Imobilizado Líquido / Patrimônio Líquido) × 100',
      substituicaoNumerica:
        iplVal !== null && isNum(b.imobilizado) && isNum(b.patrimonioLiquido)
          ? `(${fmtBRL(b.imobilizado)} / ${fmtBRL(b.patrimonioLiquido)}) × 100 = ${fmtNum(iplVal, 1)}%`
          : 'Conta de Imobilizado ou PL ausente.',
      referencia: 'Saudável ≤ 100% · Atenção 100%–130% · Crítico > 130%',
    },
    {
      id: 'composicao-endividamento',
      nome: 'Composição do Endividamento',
      categoria: 'Estrutura',
      valor: ceVal,
      unidade: '%',
      valorAnterior: cePrev,
      status: ceStatus,
      interpretacao:
        ceVal === null
          ? 'Passivo Circulante ou Passivo Total ausente para análise do perfil de prazos.'
          : ceVal <= 50
          ? `Perfil alongado: apenas ${fmtNum(ceVal, 1)}% das obrigações vencem no curto prazo.`
          : ceVal <= 65
          ? `Concentração relevante no curto prazo (${fmtNum(ceVal, 1)}% do passivo exigível), recomendando alongamento.`
          : `Descasamento elevado: ${fmtNum(ceVal, 1)}% de toda a dívida vence em até 12 meses.`,
      formula: '(Passivo Circulante / Passivo Total Exigível) × 100',
      substituicaoNumerica:
        ceVal !== null && isNum(b.passivoCirculante) && isNum(b.passivoTotal)
          ? `(${fmtBRL(b.passivoCirculante)} / ${fmtBRL(b.passivoTotal)}) × 100 = ${fmtNum(ceVal, 1)}%`
          : 'Dados insuficientes para cálculo da Composição do Endividamento.',
      referencia: 'Saudável ≤ 50% no CP · Atenção 50%–65% · Crítico > 65%',
    },
  ];

  // === 3. RENTABILIDADE & RETORNO ===
  const mbRaw = safeDiv(d.lucroBruto, d.receitaLiquida);
  const mbVal = mbRaw !== null ? round(mbRaw * 100, 1) : null;
  const mbPrevRaw = dAnt ? safeDiv(dAnt.lucroBruto, dAnt.receitaLiquida) : null;
  const mbPrev = mbPrevRaw !== null ? round(mbPrevRaw * 100, 1) : null;
  const mbStatus: IndicatorStatus =
    mbVal === null ? 'Indisponível' : mbVal >= 30 ? 'Saudável' : mbVal >= 18 ? 'Atenção' : 'Crítico';

  const moRaw = safeDiv(d.ebit, d.receitaLiquida);
  const moVal = moRaw !== null ? round(moRaw * 100, 1) : null;
  const moPrevRaw = dAnt ? safeDiv(dAnt.ebit, dAnt.receitaLiquida) : null;
  const moPrev = moPrevRaw !== null ? round(moPrevRaw * 100, 1) : null;
  const moStatus: IndicatorStatus =
    moVal === null ? 'Indisponível' : moVal >= 12 ? 'Saudável' : moVal >= 5 ? 'Atenção' : 'Crítico';

  const mlRaw = safeDiv(d.lucroLiquido, d.receitaLiquida);
  const mlVal = mlRaw !== null ? round(mlRaw * 100, 1) : null;
  const mlPrevRaw = dAnt ? safeDiv(dAnt.lucroLiquido, dAnt.receitaLiquida) : null;
  const mlPrev = mlPrevRaw !== null ? round(mlPrevRaw * 100, 1) : null;
  const mlStatus: IndicatorStatus =
    mlVal === null ? 'Indisponível' : mlVal >= 8 ? 'Saudável' : mlVal >= 3 ? 'Atenção' : 'Crítico';

  const roaRaw = safeDiv(d.lucroLiquido, b.ativoTotal);
  const roaVal = roaRaw !== null ? round(roaRaw * 100, 1) : null;
  const roaPrevRaw = dAnt && bAnt ? safeDiv(dAnt.lucroLiquido, bAnt.ativoTotal) : null;
  const roaPrev = roaPrevRaw !== null ? round(roaPrevRaw * 100, 1) : null;
  const roaStatus: IndicatorStatus =
    roaVal === null ? 'Indisponível' : roaVal >= 6 ? 'Saudável' : roaVal >= 2 ? 'Atenção' : 'Crítico';

  const roeRaw = safeDiv(d.lucroLiquido, b.patrimonioLiquido);
  const roeVal = roeRaw !== null ? round(roeRaw * 100, 1) : null;
  const roePrevRaw = dAnt && bAnt ? safeDiv(dAnt.lucroLiquido, bAnt.patrimonioLiquido) : null;
  const roePrev = roePrevRaw !== null ? round(roePrevRaw * 100, 1) : null;
  const roeStatus: IndicatorStatus =
    roeVal === null
      ? 'Indisponível'
      : (b.patrimonioLiquido ?? 0) <= 0
      ? 'Crítico'
      : roeVal >= 15
      ? 'Saudável'
      : roeVal >= 8
      ? 'Atenção'
      : 'Crítico';

  const rentabilidade: FundamentalIndicator[] = [
    {
      id: 'margem-bruta',
      nome: 'Margem Bruta',
      categoria: 'Rentabilidade',
      valor: mbVal,
      unidade: '%',
      valorAnterior: mbPrev,
      status: mbStatus,
      interpretacao:
        mbVal === null
          ? 'Lucro Bruto ou Receita Líquida indisponível para cálculo.'
          : mbVal >= 30
          ? `Boa eficiência produtiva e poder de precificação, retendo ${fmtNum(mbVal, 1)}% após custos diretos.`
          : mbVal >= 18
          ? `Margem bruta intermediária (${fmtNum(mbVal, 1)}%), sensível a oscilações de insumos e repasse de preços.`
          : `Margem bruta comprimida (${fmtNum(mbVal, 1)}%), deixando pouco espaço para absorver despesas operacionais.`,
      formula: '(Lucro Bruto / Receita Líquida) × 100',
      substituicaoNumerica:
        mbVal !== null && isNum(d.lucroBruto) && isNum(d.receitaLiquida)
          ? `(${fmtBRL(d.lucroBruto)} / ${fmtBRL(d.receitaLiquida)}) × 100 = ${fmtNum(mbVal, 1)}%`
          : 'Dados insuficientes para cálculo da Margem Bruta.',
      referencia: 'Saudável ≥ 30% · Atenção 18%–29,9% · Crítico < 18% (varia por setor)',
    },
    {
      id: 'margem-operacional',
      nome: 'Margem Operacional (EBIT)',
      categoria: 'Rentabilidade',
      valor: moVal,
      unidade: '%',
      valorAnterior: moPrev,
      status: moStatus,
      interpretacao:
        moVal === null
          ? 'EBIT ou Receita Líquida ausente para cálculo.'
          : moVal >= 12
          ? `Operação central robusta, convertendo ${fmtNum(moVal, 1)}% da receita líquida em resultado operacional.`
          : moVal >= 5
          ? `Geração operacional positiva (${fmtNum(moVal, 1)}%), mas com margem limitada diante de despesas financeiras.`
          : `Rentabilidade operacional baixa ou negativa (${fmtNum(moVal, 1)}%), sinalizando ineficiência estrutural.`,
      formula: '(EBIT / Receita Líquida) × 100',
      substituicaoNumerica:
        moVal !== null && isNum(d.ebit) && isNum(d.receitaLiquida)
          ? `(${fmtBRL(d.ebit)} / ${fmtBRL(d.receitaLiquida)}) × 100 = ${fmtNum(moVal, 1)}%`
          : 'Dados insuficientes para cálculo da Margem Operacional.',
      referencia: 'Saudável ≥ 12% · Atenção 5%–11,9% · Crítico < 5%',
    },
    {
      id: 'margem-liquida',
      nome: 'Margem Líquida',
      categoria: 'Rentabilidade',
      valor: mlVal,
      unidade: '%',
      valorAnterior: mlPrev,
      status: mlStatus,
      interpretacao:
        mlVal === null
          ? 'Lucro Líquido ou Receita Líquida ausente na DRE.'
          : mlVal >= 8
          ? `Sólida conversão final: ${fmtNum(mlVal, 1)}% de cada real faturado vira lucro líquido aos acionistas.`
          : mlVal >= 3
          ? `Margem líquida moderada (${fmtNum(mlVal, 1)}%), parcialmente comprimida pelo resultado financeiro e tributos.`
          : `Última linha pressionada (${fmtNum(mlVal, 1)}%), com baixa folga contra quedas de demanda ou alta de juros.`,
      formula: '(Lucro Líquido / Receita Líquida) × 100',
      substituicaoNumerica:
        mlVal !== null && isNum(d.lucroLiquido) && isNum(d.receitaLiquida)
          ? `(${fmtBRL(d.lucroLiquido)} / ${fmtBRL(d.receitaLiquida)}) × 100 = ${fmtNum(mlVal, 1)}%`
          : 'Dados insuficientes para cálculo da Margem Líquida.',
      referencia: 'Saudável ≥ 8% · Atenção 3%–7,9% · Crítico < 3%',
    },
    {
      id: 'roa',
      nome: 'ROA (Retorno sobre Ativos)',
      categoria: 'Rentabilidade',
      valor: roaVal,
      unidade: '%',
      valorAnterior: roaPrev,
      status: roaStatus,
      interpretacao:
        roaVal === null
          ? 'Lucro Líquido ou Ativo Total indisponível para cálculo do ROA.'
          : roaVal >= 6
          ? `Ativos empregados geram retorno eficiente de ${fmtNum(roaVal, 1)}% ao ano.`
          : roaVal >= 2
          ? `Retorno moderado sobre o ativo total (${fmtNum(roaVal, 1)}%), sugerindo oportunidade de maior giro de ativos.`
          : `Baixa produtividade dos ativos investidos (${fmtNum(roaVal, 1)}%) frente ao custo de capital.`,
      formula: '(Lucro Líquido / Ativo Total) × 100',
      substituicaoNumerica:
        roaVal !== null && isNum(d.lucroLiquido) && isNum(b.ativoTotal)
          ? `(${fmtBRL(d.lucroLiquido)} / ${fmtBRL(b.ativoTotal)}) × 100 = ${fmtNum(roaVal, 1)}%`
          : 'Dados insuficientes para cálculo do ROA.',
      referencia: 'Saudável ≥ 6% · Atenção 2%–5,9% · Crítico < 2% (Modelo DuPont)',
    },
    {
      id: 'roe',
      nome: 'ROE (Retorno sobre o PL)',
      categoria: 'Rentabilidade',
      valor: roeVal,
      unidade: '%',
      valorAnterior: roePrev,
      status: roeStatus,
      interpretacao:
        roeVal === null
          ? 'Lucro Líquido ou Patrimônio Líquido ausente para cálculo do ROE.'
          : roeVal >= 15
          ? `Retorno ao acionista atrativo (${fmtNum(roeVal, 1)}%), superando o custo de oportunidade da renda fixa.`
          : roeVal >= 8
          ? `Retorno sobre o capital próprio de ${fmtNum(roeVal, 1)}%, próximo ao custo de oportunidade em juros elevados.`
          : `Retorno insuficiente (${fmtNum(roeVal, 1)}%) para remunerar adequadamente o risco do capital próprio.`,
      formula: '(Lucro Líquido / Patrimônio Líquido) × 100',
      substituicaoNumerica:
        roeVal !== null && isNum(d.lucroLiquido) && isNum(b.patrimonioLiquido)
          ? `(${fmtBRL(d.lucroLiquido)} / ${fmtBRL(b.patrimonioLiquido)}) × 100 = ${fmtNum(roeVal, 1)}%`
          : 'Dados insuficientes para cálculo do ROE.',
      referencia: 'Saudável ≥ 15% · Atenção 8%–14,9% · Crítico < 8% (Custo de Capital BR)',
    },
  ];

  return { liquidez, estruturaCapital, rentabilidade };
}
