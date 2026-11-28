import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  Calculator,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  FinancialAnalysisResult,
  FundamentalIndicator,
  IndicatorStatus,
} from '../types/financial';
import { formatIndicatorValue, getStatusStyles } from '../utils/formatters';

interface TabIndicadoresProps {
  analysis: FinancialAnalysisResult;
}

function StatusIcon({ status }: { status: IndicatorStatus }) {
  if (status === 'Saudável') return <CheckCircle2 className="h-3.5 w-3.5" />;
  if (status === 'Atenção') return <AlertTriangle className="h-3.5 w-3.5" />;
  if (status === 'Crítico') return <AlertOctagon className="h-3.5 w-3.5" />;
  return <HelpCircle className="h-3.5 w-3.5" />;
}

interface IndicatorCardProps {
  indicator: FundamentalIndicator;
  moedaUnidade: string;
  periodoAnterior: string | null;
}

const IndicatorCard: React.FC<IndicatorCardProps> = ({
  indicator,
  moedaUnidade,
  periodoAnterior,
}) => {
  const [showMemory, setShowMemory] = useState(false);
  const statusStyles = getStatusStyles(indicator.status);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            {indicator.nome}
          </h3>
          <span
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${statusStyles.bg} ${statusStyles.text} ${statusStyles.border}`}
          >
            <StatusIcon status={indicator.status} />
            {indicator.status}
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-3">
          <span
            className={`font-mono-tabular text-2xl font-semibold tracking-tight ${
              indicator.valorAtual === null ? 'text-slate-400' : 'text-[#0F172A]'
            }`}
          >
            {formatIndicatorValue(
              indicator.valorAtual,
              indicator.unidade,
              moedaUnidade
            )}
          </span>
          {periodoAnterior && indicator.valorAnterior !== null && (
            <span className="font-mono-tabular text-xs text-slate-500">
              {periodoAnterior}:{' '}
              {formatIndicatorValue(
                indicator.valorAnterior,
                indicator.unidade,
                moedaUnidade
              )}
            </span>
          )}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
          {indicator.interpretacao}
        </p>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setShowMemory((prev) => !prev)}
          aria-expanded={showMemory}
          className="inline-flex w-full items-center justify-between text-xs font-medium text-slate-500 transition-colors hover:text-[#0F172A]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5" />
            Ver memória de cálculo
          </span>
          {showMemory ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showMemory && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
            <div>
              <span className="font-semibold text-slate-700">Fórmula: </span>
              <span className="text-slate-600">{indicator.formula}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">Cálculo: </span>
              <span className="font-mono-tabular text-[#0F172A]">
                {indicator.substituicaoNumerica}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TabIndicadores: React.FC<TabIndicadoresProps> = ({ analysis }) => {
  const { indicadores, auditoriaDados } = analysis;

  const sections = [
    {
      title: '01. Liquidez & Capital de Giro',
      subtitle: 'Capacidade de pagamento no curto prazo e folga financeira operacional',
      items: indicadores.liquidezCapitalGiro,
    },
    {
      title: '02. Estrutura de Capital & Endividamento',
      subtitle: 'Composição das fontes de financiamento e imobilização dos recursos próprios',
      items: indicadores.estruturaEndividamento,
    },
    {
      title: '03. Rentabilidade & Retorno',
      subtitle: 'Eficiência na conversão de vendas em lucro e retorno sobre o capital empregado',
      items: indicadores.rentabilidadeRetorno,
    },
  ];

  return (
    <div className="space-y-10">
      {sections.map((section) => (
        <section key={section.title} className="space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
              {section.title}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{section.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {section.items.map((ind) => (
              <IndicatorCard
                key={ind.id}
                indicator={ind}
                moedaUnidade={auditoriaDados.moedaUnidade}
                periodoAnterior={auditoriaDados.periodoAnterior}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
