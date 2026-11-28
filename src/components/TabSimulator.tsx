import React, { useMemo, useState } from 'react';
import {
  RotateCcw,
  AlertOctagon,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import type { FinancialAnalysisResult } from '../types/financial';
import {
  formatCurrencyBRL,
  formatMultiple,
  formatPercent,
} from '../utils/formatters';

interface TabSimulatorProps {
  analysis: FinancialAnalysisResult;
}

export const TabSimulator: React.FC<TabSimulatorProps> = ({ analysis }) => {
  const { balancoAtual, dreAtual } = analysis;

  // Extract deterministic Year-Base financial figures safely
  const baseRevenue = dreAtual.receitaLiquida ?? 0;
  const baseCmv = Math.abs(dreAtual.custosCmv ?? 0);
  const baseOpex = Math.abs(dreAtual.despesasOperacionais ?? 0);
  const totalBaseOpCosts = baseCmv + baseOpex;
  const baseEbit =
    dreAtual.ebit ?? (baseRevenue > 0 ? baseRevenue - totalBaseOpCosts : 0);

  // Infer gross financial expense cleanly (use explicit despesaFinanceira, or abs(resultadoFinanceiro) if negative)
  const baseFinExpense =
    dreAtual.despesaFinanceira !== null && dreAtual.despesaFinanceira > 0
      ? Math.abs(dreAtual.despesaFinanceira)
      : dreAtual.resultadoFinanceiro !== null && dreAtual.resultadoFinanceiro < 0
      ? Math.abs(dreAtual.resultadoFinanceiro)
      : 0;

  const baseFinIncome = Math.max(
    0,
    (dreAtual.resultadoFinanceiro ?? -baseFinExpense) + baseFinExpense
  );

  const baseNetIncome = dreAtual.lucroLiquido ?? 0;
  const baseEbt = dreAtual.resultadoAntesIr ?? baseEbit - baseFinExpense + baseFinIncome;

  // Effective tax rate bounded strictly to sensible Brazilian corporate tax range (0%..34%)
  const effectiveTaxRate = useMemo(() => {
    if (baseEbt > 0 && baseNetIncome < baseEbt) {
      const rate = (baseEbt - baseNetIncome) / baseEbt;
      return Math.min(0.34, Math.max(0, rate));
    }
    return 0.34;
  }, [baseEbt, baseNetIncome]);

  const baseGrossDebt =
    balancoAtual.dividaOnerosaBruta ??
    Math.max(0, (balancoAtual.passivoTotal ?? 0) * 0.55);
  const baseCash = balancoAtual.disponivel ?? 0;

  // Default variable cost share based on company CMV / (CMV + OpEx)
  const defaultVariableSharePct = useMemo(() => {
    if (totalBaseOpCosts <= 0) return 65;
    return Math.round((baseCmv / totalBaseOpCosts) * 100);
  }, [baseCmv, totalBaseOpCosts]);

  // Interactive user-controlled simulation parameters
  const [revenueDeltaPct, setRevenueDeltaPct] = useState<number>(0);
  const [variableCostSharePct, setVariableCostSharePct] = useState<number>(
    defaultVariableSharePct
  );
  const [fixedInflationPct, setFixedInflationPct] = useState<number>(4.5);
  const [cdiShockPp, setCdiShockPp] = useState<number>(0);
  const [debtChangeBRL, setDebtChangeBRL] = useState<number>(0);

  // Debt adjustment slider range scaled proportionally to company size
  const debtStep = useMemo(() => {
    const ref = Math.max(baseGrossDebt, baseRevenue * 0.2, 100_000);
    if (ref >= 50_000_000) return 1_000_000;
    if (ref >= 5_000_000) return 250_000;
    if (ref >= 500_000) return 50_000;
    return 10_000;
  }, [baseGrossDebt, baseRevenue]);

  const debtRangeMax = useMemo(() => {
    const raw = Math.max(baseGrossDebt, baseRevenue * 0.35, 1_000_000);
    return Math.ceil(raw / debtStep) * debtStep;
  }, [baseGrossDebt, baseRevenue, debtStep]);

  const applyPreset = (
    preset: 'base' | 'conservador' | 'estresse_juros' | 'expansao'
  ) => {
    if (preset === 'base') {
      setRevenueDeltaPct(0);
      setVariableCostSharePct(defaultVariableSharePct);
      setFixedInflationPct(0);
      setCdiShockPp(0);
      setDebtChangeBRL(0);
    } else if (preset === 'conservador') {
      setRevenueDeltaPct(-10);
      setVariableCostSharePct(defaultVariableSharePct);
      setFixedInflationPct(6);
      setCdiShockPp(1.5);
      setDebtChangeBRL(0);
    } else if (preset === 'estresse_juros') {
      setRevenueDeltaPct(-15);
      setVariableCostSharePct(defaultVariableSharePct);
      setFixedInflationPct(8);
      setCdiShockPp(4.0);
      setDebtChangeBRL(Math.round((baseGrossDebt * 0.25) / debtStep) * debtStep);
    } else {
      setRevenueDeltaPct(20);
      setVariableCostSharePct(defaultVariableSharePct);
      setFixedInflationPct(4.5);
      setCdiShockPp(-1.5);
      setDebtChangeBRL(-Math.round((baseGrossDebt * 0.2) / debtStep) * debtStep);
    }
  };

  // Real-time deterministic financial projection engine
  const sim = useMemo(() => {
    const revFactor = 1 + revenueDeltaPct / 100;
    const projRevenue = baseRevenue * revFactor;

    const varRatio = variableCostSharePct / 100;
    const baseVariableCosts = totalBaseOpCosts * varRatio;
    const baseFixedCosts = totalBaseOpCosts * (1 - varRatio);

    const projVariableCosts = baseVariableCosts * revFactor;
    const projFixedCosts = baseFixedCosts * (1 + fixedInflationPct / 100);
    const projTotalOpCosts = projVariableCosts + projFixedCosts;

    const projEbit = projRevenue - projTotalOpCosts;

    // Implied baseline interest rate on gross debt (fallback 14.5% a.a. if gross debt is 0)
    const impliedBaseRate =
      baseGrossDebt > 0 && baseFinExpense > 0
        ? Math.min(0.45, Math.max(0.05, baseFinExpense / baseGrossDebt))
        : 0.145;

    const projGrossDebt = Math.max(0, baseGrossDebt + debtChangeBRL);
    const projEffectiveRate = Math.max(0.01, impliedBaseRate + cdiShockPp / 100);
    const projFinExpense = projGrossDebt * projEffectiveRate;

    const projEbt = projEbit - projFinExpense + baseFinIncome;
    const projTaxes = projEbt > 0 ? projEbt * effectiveTaxRate : 0;
    const projNetIncome = projEbt - projTaxes;

    const baseNetMargin = baseRevenue > 0 ? (baseNetIncome / baseRevenue) * 100 : null;
    const projNetMargin = projRevenue > 0 ? (projNetIncome / projRevenue) * 100 : null;

    const baseCoverage = baseFinExpense > 0 ? baseEbit / baseFinExpense : null;
    const projCoverage = projFinExpense > 0 ? projEbit / projFinExpense : null;

    const baseNetDebt = baseGrossDebt - baseCash;
    const projNetDebt = projGrossDebt - baseCash;

    const baseNetDebtToEbit = baseEbit > 0 ? baseNetDebt / baseEbit : null;
    const projNetDebtToEbit = projEbit > 0 ? projNetDebt / projEbit : null;

    // Impact bridge contributions (approximate pre-tax -> post-tax impact on Net Income)
    const revenueContributionMarginDelta =
      (projRevenue - baseRevenue) - (projVariableCosts - baseVariableCosts);
    const fixedInflationDelta = -(projFixedCosts - baseFixedCosts);
    const finExpenseDelta = -(projFinExpense - baseFinExpense);

    return {
      projRevenue,
      projEbit,
      projFinExpense,
      projNetIncome,
      baseNetMargin,
      projNetMargin,
      baseCoverage,
      projCoverage,
      projGrossDebt,
      projNetDebt,
      baseNetDebtToEbit,
      projNetDebtToEbit,
      impliedBaseRatePct: impliedBaseRate * 100,
      projEffectiveRatePct: projEffectiveRate * 100,
      revenueContributionMarginDelta,
      fixedInflationDelta,
      finExpenseDelta,
      isNetIncomeNegative: projNetIncome < 0,
      isCoverageCritical: projCoverage !== null && projCoverage < 1.5,
      isCoverageWarning: projCoverage !== null && projCoverage >= 1.5 && projCoverage < 3.0,
    };
  }, [
    baseRevenue,
    totalBaseOpCosts,
    baseEbit,
    baseGrossDebt,
    baseCash,
    baseFinExpense,
    baseFinIncome,
    effectiveTaxRate,
    revenueDeltaPct,
    variableCostSharePct,
    fixedInflationPct,
    cdiShockPp,
    debtChangeBRL,
  ]);

  const comparisonChartData = [
    {
      metric: 'Receita Líq.',
      Base: Math.round(baseRevenue),
      Projetado: Math.round(sim.projRevenue),
    },
    {
      metric: 'EBIT',
      Base: Math.round(baseEbit),
      Projetado: Math.round(sim.projEbit),
    },
    {
      metric: 'Desp. Fin.',
      Base: Math.round(baseFinExpense),
      Projetado: Math.round(sim.projFinExpense),
    },
    {
      metric: 'Lucro Líq.',
      Base: Math.round(baseNetIncome),
      Projetado: Math.round(sim.projNetIncome),
    },
  ];

  const impactBridgeData = [
    {
      name: 'Margem / Receita',
      valor: Math.round(sim.revenueContributionMarginDelta),
    },
    {
      name: 'Inflação Fixa',
      valor: Math.round(sim.fixedInflationDelta),
    },
    {
      name: 'Juros & Dívida',
      valor: Math.round(sim.finExpenseDelta),
    },
    {
      name: 'Delta Lucro Líq.',
      valor: Math.round(sim.projNetIncome - baseNetIncome),
    },
  ];

  const hasCriticalAlert = sim.isNetIncomeNegative || sim.isCoverageCritical;

  return (
    <div className="space-y-6">
      {/* Top Scenario Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:px-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Simulador Técnico de Projeções &amp; Sensibilidade
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cálculo determinístico instantâneo ancorado nos saldos reais do período base (taxa
            efetiva implícita da dívida: {formatPercent(sim.impliedBaseRatePct)} a.a.).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => applyPreset('base')}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Ano Base
            </button>
            <button
              type="button"
              onClick={() => applyPreset('conservador')}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Conservador
            </button>
            <button
              type="button"
              onClick={() => applyPreset('estresse_juros')}
              className="px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Estresse de Juros
            </button>
            <button
              type="button"
              onClick={() => applyPreset('expansao')}
              className="px-2.5 py-1 text-xs font-medium text-[#059669] hover:bg-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Expansão
            </button>
          </div>

          <button
            type="button"
            onClick={() => applyPreset('base')}
            title="Restaurar Ano Base"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] border border-slate-200 rounded-lg bg-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Resetar
          </button>
        </div>
      </div>

      {/* Automatic Critical Risk Alert Banner */}
      {hasCriticalAlert && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 sm:px-6 flex items-start gap-3"
        >
          <AlertOctagon className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-red-900">
            <p className="font-bold text-[#DC2626] text-sm">
              Alerta de Solvência no Cenário Simulado
            </p>
            <p className="mt-1">
              {sim.isNetIncomeNegative &&
                'A combinação de premissas leva a empresa a prejuízo líquido projetado. '}
              {sim.isCoverageCritical &&
                `O Índice de Cobertura de Juros caiu para ${formatMultiple(
                  sim.projCoverage
                )} (abaixo do limite prudencial de 1,50x), indicando alto risco de inadimplência ou necessidade de rolagem emergencial de dívida.`}
            </p>
          </div>
        </div>
      )}

      {/* Main Grid: Controls (Left 5 cols) + Dynamic Outputs & Charts (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Simulation Sliders & Inputs */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <h3 className="text-sm font-bold text-[#0F172A] pb-3 border-b border-slate-100">
            Premissas do Cenário
          </h3>

          {/* Control 1: Revenue Variation (-30% to +50%) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="sim-revenue" className="text-xs font-semibold text-[#0F172A]">
                1. Variação na Receita Líquida
              </label>
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  revenueDeltaPct > 0
                    ? 'text-[#059669]'
                    : revenueDeltaPct < 0
                    ? 'text-[#DC2626]'
                    : 'text-[#0F172A]'
                }`}
              >
                {formatPercent(revenueDeltaPct, true, 0)}
              </span>
            </div>
            <input
              id="sim-revenue"
              type="range"
              min={-30}
              max={50}
              step={1}
              value={revenueDeltaPct}
              onChange={(e) => setRevenueDeltaPct(Number(e.target.value))}
              className="w-full finsight-slider"
            />
            <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-400">
              <span>-30%</span>
              <span>0%</span>
              <span>+50%</span>
            </div>
          </div>

          {/* Control 2: Cost Elasticity (Variable % vs Fixed Inflation %) */}
          <div className="pt-5 border-t border-slate-100 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label htmlFor="sim-var-share" className="text-xs font-semibold text-[#0F172A]">
                  2a. Custos &amp; Despesas Variáveis (% do total)
                </label>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#0F172A]">
                  {variableCostSharePct}% var / {100 - variableCostSharePct}% fixo
                </span>
              </div>
              <input
                id="sim-var-share"
                type="range"
                min={10}
                max={95}
                step={1}
                value={variableCostSharePct}
                onChange={(e) => setVariableCostSharePct(Number(e.target.value))}
                className="w-full finsight-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label htmlFor="sim-fixed-inf" className="text-xs font-semibold text-[#0F172A]">
                  2b. Inflação sobre Custos/Despesas Fixas
                </label>
                <span className="text-xs font-mono tabular-nums font-semibold text-[#D97706]">
                  +{fixedInflationPct.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%
                </span>
              </div>
              <input
                id="sim-fixed-inf"
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={fixedInflationPct}
                onChange={(e) => setFixedInflationPct(Number(e.target.value))}
                className="w-full finsight-slider"
              />
              <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-400">
                <span>0%</span>
                <span>+10%</span>
                <span>+20%</span>
              </div>
            </div>
          </div>

          {/* Control 3: Interest Rate / CDI Shock (-4.0 p.p. to +6.0 p.p.) */}
          <div className="pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="sim-cdi" className="text-xs font-semibold text-[#0F172A]">
                3. Choque na Curva de Juros / CDI
              </label>
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  cdiShockPp > 0
                    ? 'text-[#DC2626]'
                    : cdiShockPp < 0
                    ? 'text-[#059669]'
                    : 'text-[#0F172A]'
                }`}
              >
                {cdiShockPp > 0 ? '+' : ''}
                {cdiShockPp.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} p.p.
              </span>
            </div>
            <input
              id="sim-cdi"
              type="range"
              min={-4}
              max={6}
              step={0.25}
              value={cdiShockPp}
              onChange={(e) => setCdiShockPp(Number(e.target.value))}
              className="w-full finsight-slider"
            />
            <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-400">
              <span>-4,0 p.p.</span>
              <span>Taxa proj.: {formatPercent(sim.projEffectiveRatePct)}</span>
              <span>+6,0 p.p.</span>
            </div>
          </div>

          {/* Control 4: Debt Amortization / New Debt Issuance (R$) */}
          <div className="pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="sim-debt-input" className="text-xs font-semibold text-[#0F172A]">
                4. Amortização (-) ou Nova Dívida (+)
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#0F172A]">
                {debtChangeBRL > 0 ? '+' : ''}
                {formatCurrencyBRL(debtChangeBRL, true)}
              </span>
            </div>

            <input
              type="range"
              min={-debtRangeMax}
              max={debtRangeMax}
              step={debtStep}
              value={debtChangeBRL}
              onChange={(e) => setDebtChangeBRL(Number(e.target.value))}
              className="w-full finsight-slider"
            />

            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">R$</span>
              <input
                id="sim-debt-input"
                type="number"
                step={debtStep}
                value={debtChangeBRL}
                onChange={(e) => setDebtChangeBRL(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono tabular-nums text-[#0F172A] focus:border-slate-400 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
              Dívida Onerosa Projetada: {formatCurrencyBRL(sim.projGrossDebt)}
            </p>
          </div>
        </section>

        {/* Right: Comparative KPIs, Debt Risk Thermometer, and Recharts Visuals */}
        <div className="lg:col-span-7 space-y-6">
          {/* 5 Comparative Output Cards (Base vs Projected) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {[
              {
                label: 'Receita Projetada',
                base: formatCurrencyBRL(baseRevenue, true),
                proj: formatCurrencyBRL(sim.projRevenue, true),
                positive: sim.projRevenue >= baseRevenue,
              },
              {
                label: 'EBIT Projetado',
                base: formatCurrencyBRL(baseEbit, true),
                proj: formatCurrencyBRL(sim.projEbit, true),
                positive: sim.projEbit >= baseEbit,
              },
              {
                label: 'Desp. Financeira',
                base: formatCurrencyBRL(baseFinExpense, true),
                proj: formatCurrencyBRL(sim.projFinExpense, true),
                positive: sim.projFinExpense <= baseFinExpense,
              },
              {
                label: 'Lucro Líquido Proj.',
                base: formatCurrencyBRL(baseNetIncome, true),
                proj: formatCurrencyBRL(sim.projNetIncome, true),
                positive: sim.projNetIncome >= baseNetIncome && sim.projNetIncome >= 0,
                danger: sim.projNetIncome < 0,
              },
              {
                label: 'Margem Líquida Proj.',
                base: formatPercent(sim.baseNetMargin),
                proj: formatPercent(sim.projNetMargin),
                positive:
                  (sim.projNetMargin ?? 0) >= (sim.baseNetMargin ?? 0) &&
                  (sim.projNetMargin ?? 0) >= 0,
                danger: (sim.projNetMargin ?? 0) < 0,
              },
            ].map((card) => (
              <div
                key={card.label}
                className={`bg-white border rounded-xl p-4 ${
                  card.danger ? 'border-red-300 bg-red-50/30' : 'border-slate-200'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500">{card.label}</p>
                <p
                  className={`mt-1.5 text-lg font-bold font-mono tabular-nums ${
                    card.danger
                      ? 'text-[#DC2626]'
                      : card.positive
                      ? 'text-[#0F172A]'
                      : 'text-[#D97706]'
                  }`}
                >
                  {card.proj}
                </p>
                <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-400">
                  Base: {card.base}
                </p>
              </div>
            ))}
          </div>

          {/* Debt Risk Thermometer */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Termômetro de Risco de Endividamento
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  sim.isCoverageCritical || sim.isNetIncomeNegative
                    ? 'text-[#DC2626]'
                    : sim.isCoverageWarning
                    ? 'text-[#D97706]'
                    : 'text-[#059669]'
                }`}
              >
                {sim.isCoverageCritical || sim.isNetIncomeNegative ? (
                  <>
                    <AlertOctagon className="w-3.5 h-3.5" />
                    Zona Crítica
                  </>
                ) : sim.isCoverageWarning ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Atenção Moderada
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Cobertura Saudável
                  </>
                )}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">
                    Cobertura de Juros (EBIT / Desp. Fin.)
                  </span>
                  <span
                    className={`text-lg font-bold font-mono tabular-nums ${
                      sim.isCoverageCritical
                        ? 'text-[#DC2626]'
                        : sim.isCoverageWarning
                        ? 'text-[#D97706]'
                        : 'text-[#059669]'
                    }`}
                  >
                    {formatMultiple(sim.projCoverage)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      sim.isCoverageCritical
                        ? 'bg-[#DC2626]'
                        : sim.isCoverageWarning
                        ? 'bg-[#D97706]'
                        : 'bg-[#059669]'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(4, ((sim.projCoverage ?? 0) / 5) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] font-mono text-slate-400">
                  Base: {formatMultiple(sim.baseCoverage)} · Limite crítico: &lt; 1,50x
                </p>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Dívida Líquida / EBIT</span>
                  <span
                    className={`text-lg font-bold font-mono tabular-nums ${
                      sim.projNetDebtToEbit === null || sim.projNetDebtToEbit > 3.5
                        ? 'text-[#DC2626]'
                        : sim.projNetDebtToEbit > 2.5
                        ? 'text-[#D97706]'
                        : 'text-[#0F172A]'
                    }`}
                  >
                    {sim.projEbit <= 0 ? 'EBIT Neg.' : formatMultiple(sim.projNetDebtToEbit)}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      sim.projEbit <= 0 || (sim.projNetDebtToEbit ?? 0) > 3.5
                        ? 'bg-[#DC2626]'
                        : (sim.projNetDebtToEbit ?? 0) > 2.5
                        ? 'bg-[#D97706]'
                        : 'bg-[#0F172A]'
                    }`}
                    style={{
                      width: `${
                        sim.projEbit <= 0
                          ? 100
                          : Math.min(100, Math.max(4, ((sim.projNetDebtToEbit ?? 0) / 5) * 100))
                      }%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] font-mono text-slate-400">
                  Base: {formatMultiple(sim.baseNetDebtToEbit)} · Alerta: &gt; 3,50x
                </p>
              </div>
            </div>
          </section>

          {/* Comparative Recharts Bar Charts */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Cenário Base vs. Cenário Projetado (R$)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparação direta da estrutura de resultados sob as premissas selecionadas.
              </p>

              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonChartData}
                    margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="metric"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatCurrencyBRL(v, true)}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={78}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrencyBRL(Number(value))}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    />
                    <ReferenceLine y={0} stroke="#94A3B8" />
                    <Bar dataKey="Base" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Projetado" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Decomposição do Impacto na Última Linha (R$)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Efeito isolado de variação de receita/margem, inflação fixa e juros sobre o resultado.
              </p>

              <div className="mt-4 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={impactBridgeData}
                    margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatCurrencyBRL(v, true)}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={78}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrencyBRL(Number(value))}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    />
                    <ReferenceLine y={0} stroke="#94A3B8" />
                    <Bar dataKey="valor" radius={[4, 4, 0, 0]} maxBarSize={44}>
                      {impactBridgeData.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={entry.valor >= 0 ? '#059669' : '#DC2626'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
