import React from 'react';
import { TrendingUp, AlertTriangle, CheckCircle2, ArrowUpRight } from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';

interface TabHighlightsAttentionProps {
  analysis: FinancialAnalysisResult;
}

export const TabHighlightsAttention: React.FC<TabHighlightsAttentionProps> = ({ analysis }) => {
  const { destaquesPositivos, pontosAtencao } = analysis;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      {/* Left Column: Positive Highlights (Value Levers) */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#059669]" />
              Destaques Positivos — Alavancas de Valor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Contas e margens com melhor desempenho estrutural ou operacional.
            </p>
          </div>
          <span className="text-xs font-mono text-[#059669] font-medium">
            {destaquesPositivos.length} itens
          </span>
        </div>

        <div className="space-y-4">
          {destaquesPositivos.map((item, idx) => (
            <article
              key={`${item.titulo}-${idx}`}
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#059669]">{item.conta}</p>
                  <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">{item.titulo}</h3>
                </div>
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                <span>
                  AH: <strong className="text-[#059669]">{item.variacaoHorizontal}</strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  AV: <strong className="text-[#0F172A]">{item.participacaoVertical}</strong>
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span>
                  Impacto: <strong className="text-[#0F172A]">{item.impactoFinanceiro}</strong>
                </span>
              </div>

              <p className="mt-3 text-xs text-slate-600 leading-relaxed">{item.descricao}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Right Column: Attention Points & Fragilities */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D97706]" />
              Pontos de Atenção &amp; Fragilidades
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Anomalias, descasamentos de prazo e pressões financeiras com plano corretivo.
            </p>
          </div>
          <span className="text-xs font-mono text-[#DC2626] font-medium">
            {pontosAtencao.length} alertas
          </span>
        </div>

        <div className="space-y-4">
          {pontosAtencao.map((item, idx) => {
            const isCritical = item.severidade === 'Crítico';
            const isElevated = item.severidade === 'Elevado';

            const badgeClasses = isCritical
              ? 'bg-red-50 text-[#DC2626] border-red-200'
              : isElevated
              ? 'bg-orange-50 text-orange-700 border-orange-200'
              : 'bg-amber-50 text-[#D97706] border-amber-200';

            const hoverBorder = isCritical
              ? 'hover:border-red-300'
              : 'hover:border-amber-300';

            return (
              <article
                key={`${item.titulo}-${idx}`}
                className={`bg-white border border-slate-200 rounded-xl p-5 transition-colors ${hoverBorder}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-xs font-medium ${
                        isCritical ? 'text-[#DC2626]' : 'text-[#D97706]'
                      }`}
                    >
                      {item.conta}
                    </p>
                    <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">{item.titulo}</h3>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${badgeClasses}`}
                  >
                    {item.severidade}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                  <span>
                    AH:{' '}
                    <strong className={isCritical ? 'text-[#DC2626]' : 'text-[#D97706]'}>
                      {item.variacaoHorizontal}
                    </strong>
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    AV: <strong className="text-[#0F172A]">{item.participacaoVertical}</strong>
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-600 leading-relaxed">{item.descricao}</p>

                <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-start gap-2 text-xs">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#0F172A] shrink-0 mt-0.5" />
                  <p className="text-[#0F172A] leading-relaxed">
                    <span className="font-semibold">Recomendação prática:</span>{' '}
                    {item.recomendacao}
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
