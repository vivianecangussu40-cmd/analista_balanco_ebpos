import React from 'react';
import {
  ArrowUpRight,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
} from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';

interface TabDestaquesAtencaoProps {
  analysis: FinancialAnalysisResult;
}

export const TabDestaquesAtencao: React.FC<TabDestaquesAtencaoProps> = ({
  analysis,
}) => {
  const { destaquesPositivos, pontosAtencao } = analysis.destaquesEAtencoes;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      {/* Left Column: Positive Highlights */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Destaques Positivos
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Alavancas de valor e contas com evolução favorável
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
            <CheckCircle2 className="h-4 w-4" />
            {destaquesPositivos.length} alavancas
          </span>
        </div>

        <div className="space-y-4">
          {destaquesPositivos.map((item, idx) => (
            <article
              key={idx}
              className="rounded-xl border border-emerald-200 border-t-2 border-t-[#059669] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[#059669]">
                    {item.contaOuIndicador}
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    {item.titulo}
                  </h3>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#059669]" />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="font-mono-tabular font-medium text-[#0F172A]">
                  {item.variacaoHV}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-tabular font-medium text-[#059669]">
                  {item.impactoFinanceiro}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                {item.analise}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Right Column: Attention Points & Fragilities */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Pontos de Atenção & Fragilidades
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Anomalias, descasamentos e riscos com recomendação prática
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
            <AlertTriangle className="h-4 w-4" />
            {pontosAtencao.length} alertas
          </span>
        </div>

        <div className="space-y-4">
          {pontosAtencao.map((item, idx) => {
            const isCritical = item.severidade === 'Crítico';
            return (
              <article
                key={idx}
                className={`rounded-xl border border-t-2 bg-white p-5 sm:p-6 ${
                  isCritical
                    ? 'border-red-200 border-t-[#DC2626]'
                    : 'border-amber-200 border-t-[#D97706]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-medium ${
                        isCritical ? 'text-[#DC2626]' : 'text-[#D97706]'
                      }`}
                    >
                      {item.contaOuIndicador}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      {item.titulo}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${
                      isCritical
                        ? 'border-red-200 bg-red-50 text-[#DC2626]'
                        : 'border-amber-200 bg-amber-50 text-[#D97706]'
                    }`}
                  >
                    {isCritical ? (
                      <AlertOctagon className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {item.severidade}
                  </span>
                </div>

                <div className="mt-3 text-xs font-mono-tabular font-medium text-[#0F172A]">
                  {item.variacaoHV}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {item.analise}
                </p>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Recomendação prática
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.recomendacaoPratica}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
