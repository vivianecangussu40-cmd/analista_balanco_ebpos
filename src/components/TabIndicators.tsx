import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  MinusCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  FinancialAnalysisResult,
  FundamentalIndicator,
  IndicatorStatus,
} from '../types/financial';
import {
  formatCurrencyBRL,
  formatIndicatorValue,
  formatPercent,
} from '../utils/formatters';

interface TabIndicatorsProps {
  analysis: FinancialAnalysisResult;
}

function getStatusStyles(status: IndicatorStatus) {
  switch (status) {
    case 'Saudável':
      return {
        text: 'text-[#059669]',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        Icon: CheckCircle2,
      };
    case 'Atenção':
      return {
        text: 'text-[#D97706]',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        Icon: AlertTriangle,
      };
    case 'Crítico':
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-red-50',
        border: 'border-red-200',
        Icon: XCircle,
      };
    case 'Indisponível':
    default:
      return {
        text: 'text-slate-500',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        Icon: MinusCircle,
      };
  }
}

const IndicatorCard: React.FC<{ indicator: FundamentalIndicator }> = ({ indicator }) => {
  const [showFormula, setShowFormula] = useState(false);
  const style = getStatusStyles(indicator.status);
  const StatusIcon = style.Icon;

  const formattedCurrent = formatIndicatorValue(indicator.valor, indicator.unidade);
  const formattedPrev =
    indicator.valorAnterior !== null
      ? formatIndicatorValue(indicator.valorAnterior, indicator.unidade)
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#0F172A] leading-snug">
            {indicator.nome}
          </h3>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
          >
            <StatusIcon className="w-3 h-3" />
            {indicator.status}
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-[#0F172A]">
            {formattedCurrent}
          </span>
          {formattedPrev && (
            <span className="text-xs font-mono tabular-nums text-slate-400">
              ant. {formattedPrev}
            </span>
          )}
        </div>

        <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
          {indicator.interpretacao}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setShowFormula((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-medium text-slate-500 hover:text-[#0F172A] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" />
            Ver memória de cálculo
          </span>
          {showFormula ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {showFormula && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 text-[11px]">
            <div>
              <span className="block text-slate-400">Fórmula</span>
              <code className="font-mono text-[#0F172A] break-words">{indicator.formula}</code>
            </div>
            <div>
              <span className="block text-slate-400">Substituição numérica</span>
              <code className="font-mono text-slate-700 tabular-nums break-words">
                {indicator.substituicaoNumerica}
              </code>
            </div>
            <div>
              <span className="block text-slate-400">Referência clássica</span>
              <span className="text-slate-600">{indicator.referencia}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TabIndicators: React.FC<TabIndicatorsProps> = ({ analysis }) => {
  const [ahAvFilter, setAhAvFilter] = useState<'Balanço' | 'DRE'>('Balanço');
  const { indicadores, analiseHorizontalVertical, auditoria } = analysis;

  const sections = [
    {
      title: 'Liquidez & Capital de Giro',
      subtitle: 'Capacidade de pagamento no curto prazo e folga financeira operacional.',
      items: indicadores.liquidez,
    },
    {
      title: 'Estrutura de Capital & Endividamento',
      subtitle: 'Dependência de capital de terceiros, perfil de vencimentos e imobilização.',
      items: indicadores.estruturaCapital,
    },
    {
      title: 'Rentabilidade & Retorno',
      subtitle: 'Eficiência operacional, preservação de margens e retorno sobre ativos e capital próprio.',
      items: indicadores.rentabilidade,
    },
  ];

  const filteredRows = analiseHorizontalVertical.filter(
    (row) => row.demonstrativo === ahAvFilter
  );

  return (
    <div className="space-y-10">
      {/* 3 Fundamentalist Indicator Sections */}
      {sections.map((section) => (
        <section key={section.title}>
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#0F172A]">{section.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          </div>

          {section.items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {section.items.map((ind) => (
                <IndicatorCard key={ind.id || ind.nome} indicator={ind} />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-500">
              Não houve contas suficientes no demonstrativo para calcular os indicadores desta seção.
            </div>
          )}
        </section>
      ))}

      {/* Consolidated Horizontal & Vertical Analysis Table */}
      {analiseHorizontalVertical.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 sm:px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Análise Horizontal (AH) &amp; Vertical (AV)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Base AV: {ahAvFilter === 'Balanço' ? 'Ativo Total (100%)' : 'Receita Líquida (100%)'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setAhAvFilter('Balanço')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  ahAvFilter === 'Balanço'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Balanço Patrimonial
              </button>
              <button
                type="button"
                onClick={() => setAhAvFilter('DRE')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  ahAvFilter === 'DRE'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                DRE
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-6">Conta Contábil</th>
                  {auditoria.periodoAnterior && (
                    <th className="py-3 px-4 text-right font-mono">{auditoria.periodoAnterior}</th>
                  )}
                  <th className="py-3 px-4 text-right font-mono">{auditoria.periodoAtual}</th>
                  {auditoria.periodoAnterior && (
                    <th className="py-3 px-4 text-right font-mono">AH (%)</th>
                  )}
                  {auditoria.periodoAnterior && (
                    <th className="py-3 px-4 text-right font-mono">AV Ant. (%)</th>
                  )}
                  <th className="py-3 px-6 text-right font-mono">AV Atual (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRows.map((row, idx) => (
                  <tr key={`${row.conta}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-6 font-medium text-[#0F172A]">{row.conta}</td>
                    {auditoria.periodoAnterior && (
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrencyBRL(row.valorAnterior)}
                      </td>
                    )}
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrencyBRL(row.valorAtual)}
                    </td>
                    {auditoria.periodoAnterior && (
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-medium ${
                          row.variacaoHorizontalPct === null
                            ? 'text-slate-400'
                            : row.variacaoHorizontalPct >= 0
                            ? 'text-[#059669]'
                            : 'text-[#DC2626]'
                        }`}
                      >
                        {formatPercent(row.variacaoHorizontalPct, true)}
                      </td>
                    )}
                    {auditoria.periodoAnterior && (
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                        {formatPercent(row.analiseVerticalAnteriorPct)}
                      </td>
                    )}
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-[#0F172A]">
                      {formatPercent(row.analiseVerticalAtualPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
