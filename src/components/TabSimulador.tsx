import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts';
import type { FinancialAnalysisResult } from '../types/financial';
import {
  formatMoney,
  formatMultiple,
  formatPercent,
} from '../utils/formatters';

interface TabSimuladorProps {
  analysis: FinancialAnalysisResult;
}

export const TabSimulador: React.FC<TabSimuladorProps> = ({ analysis }) => {
  const { saldosBalanco, saldosDre, auditoriaDados } = analysis;
  const unit = auditoriaDados.moedaUnidade || 'R$ mil';

  // Extract Base Year deterministic inputs
  const baseData = useMemo(() => {
    const receitaBase = saldosDre.receitaLiquida.atual ?? 0;
    const custosBase = Math.abs(saldosDre.custosCmv.atual ?? 0);
    const despesasOpBase = Math.abs(saldosDre.despesasOperacionais.atual ?? 0);
    const ebitBase =
      saldosDre.ebit.atual ?? receitaBase - custosBase - despesasOpBase;
    const totalCustosDespesasBase = Math.max(0, receitaBase - ebitBase);

    const receitaFinBase = Math.max(0, saldosDre.receitaFinanceira.atual ?? 0);
    const despesaFinRaw = saldosDre.despesaFinanceira.atual;
    const resFinRaw = saldosDre.resultadoFinanceiro.atual;
    const despesaFinBase =
      despesaFinRaw !== null && despesaFinRaw !== undefined
        ? Math.abs(despesaFinRaw)
        : resFinRaw !== null && resFinRaw !== undefined && resFinRaw < 0
          ? Math.abs(resFinRaw)
          : 0;

    const lairBase = ebitBase + receitaFinBase - despesaFinBase;
    const irBase = Math.abs(saldosDre.irCsll.atual ?? 0);
    const lucroBase =
      saldosDre.lucroLiquido.atual ?? lairBase - irBase;

    const dividaBrutaBase = Math.max(
      0,
      saldosBalanco.dividaOnerosaBruta.atual ?? 0
    );
    const disponivelBase = Math.max(0, saldosBalanco.disponivel.atual ?? 0);
    const dividaLiquidaBase = dividaBrutaBase - disponivelBase;

    const aliquotaEfetiva =
      lairBase > 0 && irBase >= 0
        ? Math.min(0.34, Math.max(0, irBase / lairBase))
        : 0.25;

    const taxaJurosBase =
      dividaBrutaBase > 0 && despesaFinBase > 0
        ? despesaFinBase / dividaBrutaBase
        : 0.135;

    return {
      receitaBase,
      ebitBase,
      totalCustosDespesasBase,
      receitaFinBase,
      despesaFinBase,
      lairBase,
      irBase,
      lucroBase,
      margemLiquidaBase:
        receitaBase > 0 ? (lucroBase / receitaBase) * 100 : 0,
      dividaBrutaBase,
      disponivelBase,
      dividaLiquidaBase,
      aliquotaEfetiva,
      taxaJurosBase,
      coberturaBase:
        despesaFinBase > 0 ? ebitBase / despesaFinBase : null,
      alavancagemBase:
        ebitBase > 0 ? dividaLiquidaBase / ebitBase : null,
    };
  }, [saldosBalanco, saldosDre]);

  // Interactive parameters
  const [variacaoReceitaPct, setVariacaoReceitaPct] = useState<number>(0);
  const [pctCustosVariaveis, setPctCustosVariaveis] = useState<number>(65);
  const [inflacaoFixosPct, setInflacaoFixosPct] = useState<number>(0);
  const [choqueJurosPp, setChoqueJurosPp] = useState<number>(0);
  const [variacaoDivida, setVariacaoDivida] = useState<number>(0);

  const handleReset = () => {
    setVariacaoReceitaPct(0);
    setPctCustosVariaveis(65);
    setInflacaoFixosPct(0);
    setChoqueJurosPp(0);
    setVariacaoDivida(0);
  };

  const applyStressPreset = () => {
    setVariacaoReceitaPct(-12);
    setPctCustosVariaveis(55);
    setInflacaoFixosPct(8.5);
    setChoqueJurosPp(3.5);
    setVariacaoDivida(0);
  };

  const applyExpansionPreset = () => {
    setVariacaoReceitaPct(20);
    setPctCustosVariaveis(65);
    setInflacaoFixosPct(4.0);
    setChoqueJurosPp(-1.5);
    setVariacaoDivida(
      baseData.dividaBrutaBase > 0
        ? -Math.round(baseData.dividaBrutaBase * 0.25)
        : 0
    );
  };

  // Real-time deterministic projection math
  const sim = useMemo(() => {
    const revFactor = 1 + variacaoReceitaPct / 100;
    const fixFactor = 1 + inflacaoFixosPct / 100;

    const receitaProj = baseData.receitaBase * revFactor;
    const custoVarBase =
      baseData.totalCustosDespesasBase * (pctCustosVariaveis / 100);
    const custoFixBase =
      baseData.totalCustosDespesasBase * (1 - pctCustosVariaveis / 100);

    const custoVarProj = custoVarBase * revFactor;
    const custoFixProj = custoFixBase * fixFactor;
    const ebitProj = receitaProj - custoVarProj - custoFixProj;

    const dividaBrutaProj = Math.max(
      0,
      baseData.dividaBrutaBase + variacaoDivida
    );
    const taxaJurosProj = Math.max(
      0.005,
      baseData.taxaJurosBase + choqueJurosPp / 100
    );

    const despesaFinProj =
      baseData.dividaBrutaBase > 0
        ? dividaBrutaProj * taxaJurosProj
        : Math.max(
            0,
            baseData.despesaFinBase * Math.max(0, 1 + choqueJurosPp * 0.08) +
              Math.max(0, variacaoDivida) * taxaJurosProj
          );

    const resultadoFinProj = baseData.receitaFinBase - despesaFinProj;
    const lairProj = ebitProj + resultadoFinProj;
    const irProj = lairProj > 0 ? lairProj * baseData.aliquotaEfetiva : 0;
    const lucroProj = lairProj - irProj;
    const margemLiquidaProj =
      receitaProj > 0 ? (lucroProj / receitaProj) * 100 : 0;

    const dividaLiquidaProj = dividaBrutaProj - baseData.disponivelBase;
    const coberturaProj =
      despesaFinProj > 0 ? ebitProj / despesaFinProj : null;
    const alavancagemProj =
      ebitProj > 0 ? dividaLiquidaProj / ebitProj : null;

    // Driver decomposition for net income impact
    const ebitSemInflacaoFixa =
      receitaProj - custoVarProj - custoFixBase;
    const impactoReceitaVolume = ebitSemInflacaoFixa - baseData.ebitBase;
    const impactoInflacaoFixos = -(custoFixProj - custoFixBase);
    const impactoJurosDivida = -(despesaFinProj - baseData.despesaFinBase);
    const impactoTributos = -(irProj - baseData.irBase);

    return {
      receitaProj,
      ebitProj,
      despesaFinProj,
      lucroProj,
      margemLiquidaProj,
      dividaBrutaProj,
      dividaLiquidaProj,
      taxaJurosProjPct: taxaJurosProj * 100,
      coberturaProj,
      alavancagemProj,
      impactoReceitaVolume,
      impactoInflacaoFixos,
      impactoJurosDivida,
      impactoTributos,
    };
  }, [
    baseData,
    variacaoReceitaPct,
    pctCustosVariaveis,
    inflacaoFixosPct,
    choqueJurosPp,
    variacaoDivida,
  ]);

  const isNegativeProfit = sim.lucroProj < 0;
  const isLowCoverage =
    sim.coberturaProj !== null && sim.coberturaProj < 1.5;
  const isHighLeverage =
    sim.alavancagemProj === null || sim.alavancagemProj > 3.5;

  const chartData = [
    {
      indicador: 'Receita Líquida',
      Base: Number(baseData.receitaBase.toFixed(1)),
      Projetado: Number(sim.receitaProj.toFixed(1)),
    },
    {
      indicador: 'EBIT',
      Base: Number(baseData.ebitBase.toFixed(1)),
      Projetado: Number(sim.ebitProj.toFixed(1)),
    },
    {
      indicador: 'Desp. Financeira',
      Base: Number(baseData.despesaFinBase.toFixed(1)),
      Projetado: Number(sim.despesaFinProj.toFixed(1)),
    },
    {
      indicador: 'Lucro Líquido',
      Base: Number(baseData.lucroBase.toFixed(1)),
      Projetado: Number(sim.lucroProj.toFixed(1)),
    },
  ];

  const minDebtChange = -Math.round(baseData.dividaBrutaBase);
  const maxDebtChange = Math.max(
    10000,
    Math.round(Math.max(baseData.dividaBrutaBase, baseData.receitaBase * 0.5))
  );

  const deltaPercent = (proj: number, base: number): string => {
    if (base === 0) return 'N/D';
    const pct = ((proj - base) / Math.abs(base)) * 100;
    return formatPercent(pct, 1, true);
  };

  return (
    <div className="space-y-8">
      {/* Top Scenario Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white px-5 py-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Simulador de Sensibilidade & Estresse Financeiro
          </h2>
          <p className="text-xs text-slate-500">
            Cálculo determinístico em tempo real sobre os saldos de{' '}
            {auditoriaDados.periodoAtual} ({unit})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={applyStressPreset}
            className="whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-red-100"
          >
            Cenário de Estresse (Selic +3,5 p.p.)
          </button>
          <button
            type="button"
            onClick={applyExpansionPreset}
            className="whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-[#059669] transition-colors hover:bg-emerald-100"
          >
            Expansão + Desalavancagem
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar Base
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Controls Panel */}
        <div className="lg:col-span-5">
          <div className="space-y-6 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Premissas do Cenário Projetado
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Ajuste as alavancas operacionais e financeiras abaixo
              </p>
            </div>

            {/* 1. Receita Líquida */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-receita"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  1. Variação na Receita Líquida
                </label>
                <span
                  className={`font-mono-tabular text-sm font-semibold ${
                    variacaoReceitaPct > 0
                      ? 'text-[#059669]'
                      : variacaoReceitaPct < 0
                        ? 'text-[#DC2626]'
                        : 'text-[#0F172A]'
                  }`}
                >
                  {formatPercent(variacaoReceitaPct, 1, true)}
                </span>
              </div>
              <input
                id="sim-receita"
                type="range"
                min={-30}
                max={50}
                step={0.5}
                value={variacaoReceitaPct}
                onChange={(e) => setVariacaoReceitaPct(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <div className="flex justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>-30%</span>
                <span>0%</span>
                <span>+50%</span>
              </div>
            </div>

            {/* 2A. Elasticidade Custos Variáveis vs Fixos */}
            <div className="space-y-2 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-var"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  2. Estrutura de Custos (Variáveis vs. Fixos)
                </label>
                <span className="font-mono-tabular text-xs font-semibold text-[#0F172A]">
                  {pctCustosVariaveis}% Var · {100 - pctCustosVariaveis}% Fixo
                </span>
              </div>
              <input
                id="sim-var"
                type="range"
                min={0}
                max={100}
                step={5}
                value={pctCustosVariaveis}
                onChange={(e) => setPctCustosVariaveis(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <p className="text-[11px] text-slate-500">
                Parcela variável acompanha a receita; parcela fixa sofre apenas a
                inflação abaixo.
              </p>
            </div>

            {/* 2B. Inflação sobre Fixos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-inflacao"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Inflação sobre Custos e Despesas Fixas
                </label>
                <span
                  className={`font-mono-tabular text-sm font-semibold ${
                    inflacaoFixosPct > 8 ? 'text-[#D97706]' : 'text-[#0F172A]'
                  }`}
                >
                  {formatPercent(inflacaoFixosPct, 1, true)}
                </span>
              </div>
              <input
                id="sim-inflacao"
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={inflacaoFixosPct}
                onChange={(e) => setInflacaoFixosPct(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <div className="flex justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>0%</span>
                <span>+10%</span>
                <span>+20%</span>
              </div>
            </div>

            {/* 3. Curva de Juros (Choque CDI/Selic) */}
            <div className="space-y-2 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-juros"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  3. Curva de Juros (Choque na Taxa Básica / CDI)
                </label>
                <span
                  className={`font-mono-tabular text-sm font-semibold ${
                    choqueJurosPp > 0
                      ? 'text-[#DC2626]'
                      : choqueJurosPp < 0
                        ? 'text-[#059669]'
                        : 'text-[#0F172A]'
                  }`}
                >
                  {choqueJurosPp > 0 ? '+' : ''}
                  {choqueJurosPp.toFixed(2).replace('.', ',')} p.p.
                </span>
              </div>
              <input
                id="sim-juros"
                type="range"
                min={-4}
                max={6}
                step={0.25}
                value={choqueJurosPp}
                onChange={(e) => setChoqueJurosPp(Number(e.target.value))}
                className="finsight-slider w-full"
              />
              <div className="flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>-4,0 p.p.</span>
                <span>
                  Custo efetivo: {formatPercent(sim.taxaJurosProjPct, 2)} a.a.
                </span>
                <span>+6,0 p.p.</span>
              </div>
            </div>

            {/* 4. Amortização ou Captação de Dívida */}
            <div className="space-y-2.5 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-divida"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  4. Amortização (−) ou Nova Dívida (+) ({unit})
                </label>
                <span className="font-mono-tabular text-xs text-slate-500">
                  Dívida Base: {formatMoney(baseData.dividaBrutaBase, unit)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="sim-divida"
                  type="number"
                  min={minDebtChange}
                  max={maxDebtChange}
                  step={Math.max(100, Math.round(baseData.dividaBrutaBase * 0.05))}
                  value={variacaoDivida}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isNaN(val)) return;
                    setVariacaoDivida(Math.max(minDebtChange, val));
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setVariacaoDivida(0)}
                  className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Zerar
                </button>
              </div>

              {baseData.dividaBrutaBase > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setVariacaoDivida(-Math.round(baseData.dividaBrutaBase * 0.5))
                    }
                    className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Amortizar 50%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVariacaoDivida(-Math.round(baseData.dividaBrutaBase * 0.2))
                    }
                    className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Amortizar 20%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVariacaoDivida(Math.round(baseData.dividaBrutaBase * 0.2))
                    }
                    className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Captar +20%
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Real-Time Outputs, Risk Thermometer & Chart */}
        <div className="space-y-6 lg:col-span-7">
          {/* Alert Banner if simulation triggers financial distress */}
          {(isNegativeProfit || isLowCoverage) && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-[#DC2626]"
            >
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Alerta de Estresse Financeiro no Cenário Projetado
                </p>
                <p className="mt-1 text-xs leading-relaxed text-red-800">
                  {isNegativeProfit &&
                    'O choque simulado torna o Lucro Líquido negativo, consumindo patrimônio líquido. '}
                  {isLowCoverage &&
                    `O Índice de Cobertura de Juros caiu para ${formatMultiple(
                      sim.coberturaProj
                    )} (abaixo do limite prudencial de 1,50x), indicando risco elevado de aperto de caixa para honrar o serviço da dívida.`}
                </p>
              </div>
            </div>
          )}

          {/* Comparative Cards: Base vs Projected */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Receita Projetada
              </p>
              <p className="font-mono-tabular mt-1.5 text-xl font-semibold text-[#0F172A]">
                {formatMoney(sim.receitaProj, unit)}
              </p>
              <p className="font-mono-tabular mt-1 text-xs text-slate-500">
                Base: {formatMoney(baseData.receitaBase, unit)} (
                {deltaPercent(sim.receitaProj, baseData.receitaBase)})
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">EBIT Projetado</p>
              <p
                className={`font-mono-tabular mt-1.5 text-xl font-semibold ${
                  sim.ebitProj < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                }`}
              >
                {formatMoney(sim.ebitProj, unit)}
              </p>
              <p className="font-mono-tabular mt-1 text-xs text-slate-500">
                Base: {formatMoney(baseData.ebitBase, unit)} (
                {deltaPercent(sim.ebitProj, baseData.ebitBase)})
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Despesa Financeira Proj.
              </p>
              <p
                className={`font-mono-tabular mt-1.5 text-xl font-semibold ${
                  sim.despesaFinProj > baseData.despesaFinBase * 1.15
                    ? 'text-[#D97706]'
                    : 'text-[#0F172A]'
                }`}
              >
                {formatMoney(sim.despesaFinProj, unit)}
              </p>
              <p className="font-mono-tabular mt-1 text-xs text-slate-500">
                Base: {formatMoney(baseData.despesaFinBase, unit)} (
                {deltaPercent(sim.despesaFinProj, baseData.despesaFinBase)})
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:col-span-1 xl:col-span-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Lucro Líquido Projetado
                </p>
                <span
                  className={`font-mono-tabular text-xs font-semibold ${
                    sim.lucroProj >= baseData.lucroBase
                      ? 'text-[#059669]'
                      : sim.lucroProj < 0
                        ? 'text-[#DC2626]'
                        : 'text-[#D97706]'
                  }`}
                >
                  {deltaPercent(sim.lucroProj, baseData.lucroBase)} vs. Base
                </span>
              </div>
              <p
                className={`font-mono-tabular mt-1.5 text-2xl font-bold ${
                  sim.lucroProj < 0
                    ? 'text-[#DC2626]'
                    : sim.lucroProj >= baseData.lucroBase
                      ? 'text-[#059669]'
                      : 'text-[#0F172A]'
                }`}
              >
                {formatMoney(sim.lucroProj, unit)}
              </p>
              <p className="font-mono-tabular mt-1 text-xs text-slate-500">
                Base: {formatMoney(baseData.lucroBase, unit)} · Dívida Bruta
                Proj.: {formatMoney(sim.dividaBrutaProj, unit)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Margem Líquida Proj.
              </p>
              <p
                className={`font-mono-tabular mt-1.5 text-xl font-semibold ${
                  sim.margemLiquidaProj < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                }`}
              >
                {formatPercent(sim.margemLiquidaProj, 2)}
              </p>
              <p className="font-mono-tabular mt-1 text-xs text-slate-500">
                Base: {formatPercent(baseData.margemLiquidaBase, 2)}
              </p>
            </div>
          </div>

          {/* Debt Risk Thermometer */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  Termômetro de Risco de Endividamento
                </h3>
                <p className="text-xs text-slate-500">
                  Capacidade de cobertura dos juros e alavancagem financeira
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  isLowCoverage || isNegativeProfit
                    ? 'border-red-200 bg-red-50 text-[#DC2626]'
                    : isHighLeverage
                      ? 'border-amber-200 bg-amber-50 text-[#D97706]'
                      : 'border-emerald-200 bg-emerald-50 text-[#059669]'
                }`}
              >
                {isLowCoverage || isNegativeProfit ? (
                  <AlertOctagon className="h-3.5 w-3.5" />
                ) : isHighLeverage ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {isLowCoverage || isNegativeProfit
                  ? 'Risco Crítico'
                  : isHighLeverage
                    ? 'Atenção Moderada'
                    : 'Capacidade Saudável'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Cobertura de Juros (EBIT / Desp. Fin.)
                  </span>
                  <span
                    className={`font-mono-tabular text-lg font-bold ${
                      isLowCoverage ? 'text-[#DC2626]' : 'text-[#0F172A]'
                    }`}
                  >
                    {sim.coberturaProj === null
                      ? 'Sem dívida/juros'
                      : formatMultiple(sim.coberturaProj)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-200 ${
                      sim.coberturaProj === null
                        ? 'bg-emerald-500'
                        : sim.coberturaProj < 1.5
                          ? 'bg-[#DC2626]'
                          : sim.coberturaProj < 2.5
                            ? 'bg-[#D97706]'
                            : 'bg-[#059669]'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(4, ((sim.coberturaProj ?? 4) / 5) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <p className="font-mono-tabular text-[11px] text-slate-500">
                  Base: {formatMultiple(baseData.coberturaBase)} · Limite
                  prudencial mínimo: 1,50x
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-600">
                    Dívida Líquida / EBIT
                  </span>
                  <span
                    className={`font-mono-tabular text-lg font-bold ${
                      isHighLeverage ? 'text-[#D97706]' : 'text-[#0F172A]'
                    }`}
                  >
                    {sim.alavancagemProj === null
                      ? 'EBIT ≤ 0'
                      : formatMultiple(sim.alavancagemProj)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all duration-200 ${
                      sim.alavancagemProj === null || sim.alavancagemProj > 3.5
                        ? 'bg-[#DC2626]'
                        : sim.alavancagemProj > 2.0
                          ? 'bg-[#D97706]'
                          : 'bg-[#059669]'
                    }`}
                    style={{
                      width: `${
                        sim.alavancagemProj === null
                          ? 100
                          : Math.min(
                              100,
                              Math.max(6, (Math.max(0, sim.alavancagemProj) / 5) * 100)
                            )
                      }%`,
                    }}
                  />
                </div>
                <p className="font-mono-tabular text-[11px] text-slate-500">
                  Base: {formatMultiple(baseData.alavancagemBase)} · Dívida Líq.
                  Proj.: {formatMoney(sim.dividaLiquidaProj, unit)}
                </p>
              </div>
            </div>
          </div>

          {/* Comparative Chart + Bottom-Line Attribution */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  Comparativo Base vs. Projetado ({unit})
                </h3>
                <p className="text-xs text-slate-500">
                  Impacto combinado de receita, estrutura de custos e juros na
                  última linha
                </p>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="indicador"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      new Intl.NumberFormat('pt-BR', {
                        notation: 'compact',
                        maximumFractionDigits: 1,
                      }).format(v)
                    }
                  />
                  <ReferenceLine y={0} stroke="#94A3B8" />
                  <Tooltip
                    formatter={(value) =>
                      formatMoney(Number(value ?? 0), unit, { showUnit: true })
                    }
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar
                    dataKey="Base"
                    name="Cenário Base"
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="Projetado"
                    name="Cenário Projetado"
                    fill="#0F172A"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Sensitivity Breakdown Strip */}
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-slate-500">Efeito Receita</p>
                <p
                  className={`font-mono-tabular text-xs font-semibold ${
                    sim.impactoReceitaVolume >= 0
                      ? 'text-[#059669]'
                      : 'text-[#DC2626]'
                  }`}
                >
                  {sim.impactoReceitaVolume > 0 ? '+' : ''}
                  {formatMoney(sim.impactoReceitaVolume, unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Inflação Fixos</p>
                <p
                  className={`font-mono-tabular text-xs font-semibold ${
                    sim.impactoInflacaoFixos < 0
                      ? 'text-[#DC2626]'
                      : 'text-slate-700'
                  }`}
                >
                  {formatMoney(sim.impactoInflacaoFixos, unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Juros & Dívida</p>
                <p
                  className={`font-mono-tabular text-xs font-semibold ${
                    sim.impactoJurosDivida >= 0
                      ? 'text-[#059669]'
                      : 'text-[#DC2626]'
                  }`}
                >
                  {sim.impactoJurosDivida > 0 ? '+' : ''}
                  {formatMoney(sim.impactoJurosDivida, unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Efeito Tributário</p>
                <p className="font-mono-tabular text-xs font-semibold text-slate-700">
                  {sim.impactoTributos > 0 ? '+' : ''}
                  {formatMoney(sim.impactoTributos, unit)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
