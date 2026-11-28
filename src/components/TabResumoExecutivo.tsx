import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  TrendingUp,
} from 'lucide-react';
import type { FinancialAnalysisResult, RiskItem, RiskLevel } from '../types/financial';
import { getRiskStyles } from '../utils/formatters';

interface TabResumoExecutivoProps {
  analysis: FinancialAnalysisResult;
}

function RiskIcon({ nivel }: { nivel: RiskLevel }) {
  if (nivel === 'Baixo') return <ShieldCheck className="h-3.5 w-3.5" />;
  if (nivel === 'Moderado') return <AlertTriangle className="h-3.5 w-3.5" />;
  return <AlertOctagon className="h-3.5 w-3.5" />;
}

export const TabResumoExecutivo: React.FC<TabResumoExecutivoProps> = ({
  analysis,
}) => {
  const { resumoExecutivo } = analysis;
  const { classificacaoRiscos, quadroConclusao } = resumoExecutivo;

  const riskDimensions: Array<{ key: string; label: string; item: RiskItem }> = [
    { key: 'liquidez', label: 'Liquidez', item: classificacaoRiscos.liquidez },
    { key: 'operacional', label: 'Operacional', item: classificacaoRiscos.operacional },
    { key: 'patrimonial', label: 'Patrimonial', item: classificacaoRiscos.patrimonial },
    { key: 'endividamento', label: 'Endividamento', item: classificacaoRiscos.endividamento },
    { key: 'rentabilidade', label: 'Rentabilidade', item: classificacaoRiscos.rentabilidade },
  ];

  const paragraphs = [
    {
      index: '01.',
      title: 'Saúde operacional, receita e eficiência de margens',
      body: resumoExecutivo.paragrafo1SaudeOperacional,
    },
    {
      index: '02.',
      title: 'Equilíbrio financeiro, liquidez de curto prazo e endividamento',
      body: resumoExecutivo.paragrafo2EquilibrioFinanceiro,
    },
    {
      index: '03.',
      title: 'Veredito gerencial, geração de valor e prioridade de ação',
      body: resumoExecutivo.paragrafo3VereditoGerencial,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* 3-Paragraph Executive Diagnosis */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
            <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Diagnóstico Técnico Executivo
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Síntese objetiva em 3 parágrafos orientada à tomada de decisão
                </p>
              </div>
              <TrendingUp className="h-5 w-5 text-slate-400" />
            </div>

            <div className="divide-y divide-slate-200">
              {paragraphs.map((p, idx) => (
                <article
                  key={p.index}
                  className={idx === 0 ? 'pb-6' : idx === 2 ? 'pt-6' : 'py-6'}
                >
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    <span className="font-mono-tabular mr-2 text-slate-400">
                      {p.index}
                    </span>
                    {p.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-slate-700">
                    {p.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Risk Classification Panel */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
            <div className="mb-5 border-b border-slate-200 pb-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                Painel de Classificação de Riscos
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Avaliação multidimensional baseada nos saldos extraídos
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {riskDimensions.map((dim) => {
                const styles = getRiskStyles(dim.item.nivel);
                return (
                  <div key={dim.key} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {dim.label}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold ${styles.bg} ${styles.text} ${styles.border}`}
                      >
                        <RiskIcon nivel={dim.item.nivel} />
                        {dim.item.nivel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {dim.item.justificativa}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Executive Conclusion Board */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
        <div className="mb-6 border-b border-slate-200 pb-4">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Quadro de Conclusão Executiva
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Plano direto de leitura para diretoria, conselho ou comitê financeiro
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 divide-y divide-slate-200 md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x lg:divide-slate-200">
          <div className="pt-4 first:pt-0 md:pt-0 lg:pr-6">
            <p className="text-xs font-semibold tracking-wide text-slate-500">
              Situação Atual
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#0F172A]">
              {quadroConclusao.situacaoAtual}
            </p>
          </div>

          <div className="pt-4 md:pt-0 lg:px-6">
            <p className="text-xs font-semibold tracking-wide text-[#D97706]">
              Principal Problema
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#0F172A]">
              {quadroConclusao.principalProblema}
            </p>
          </div>

          <div className="pt-4 md:pt-0 lg:px-6">
            <p className="text-xs font-semibold tracking-wide text-[#DC2626]">
              Principal Risco
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#0F172A]">
              {quadroConclusao.principalRisco}
            </p>
          </div>

          <div className="pt-4 md:pt-0 lg:pl-6">
            <p className="text-xs font-semibold tracking-wide text-[#059669]">
              Prioridade de Correção
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#0F172A]">
              {quadroConclusao.prioridadeCorrecao}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
