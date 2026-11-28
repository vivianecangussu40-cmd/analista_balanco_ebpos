import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Info,
  Target,
  Activity,
  Briefcase,
} from 'lucide-react';
import type { FinancialAnalysisResult, RiskLevel } from '../types/financial';

interface TabExecutiveSummaryProps {
  analysis: FinancialAnalysisResult;
}

function getRiskStyle(nivel: RiskLevel): {
  text: string;
  bg: string;
  border: string;
  barWidth: string;
  barColor: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (nivel) {
    case 'Baixo':
      return {
        text: 'text-[#059669]',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        barWidth: 'w-1/4',
        barColor: 'bg-[#059669]',
        Icon: ShieldCheck,
      };
    case 'Moderado':
      return {
        text: 'text-[#D97706]',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        barWidth: 'w-2/4',
        barColor: 'bg-[#D97706]',
        Icon: Info,
      };
    case 'Elevado':
      return {
        text: 'text-orange-700',
        bg: 'bg-orange-50',
        border: 'border-orange-200',
        barWidth: 'w-3/4',
        barColor: 'bg-orange-600',
        Icon: AlertTriangle,
      };
    case 'Crítico':
    default:
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-red-50',
        border: 'border-red-200',
        barWidth: 'w-full',
        barColor: 'bg-[#DC2626]',
        Icon: AlertOctagon,
      };
  }
}

export const TabExecutiveSummary: React.FC<TabExecutiveSummaryProps> = ({ analysis }) => {
  const { resumoExecutivo, mapaRiscos, conclusaoExecutiva, auditoria } = analysis;

  const paragraphs = [
    {
      index: '01',
      title: 'Saúde Operacional, Receita e Eficiência de Margens',
      body: resumoExecutivo.paragrafo1SaudeOperacional,
    },
    {
      index: '02',
      title: 'Equilíbrio Financeiro, Liquidez e Endividamento',
      body: resumoExecutivo.paragrafo2EquilibrioFinanceiro,
    },
    {
      index: '03',
      title: 'Veredito Gerencial, Principal Risco e Prioridade Imediata',
      body: resumoExecutivo.paragrafo3VereditoGerencial,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Main Grid: 3-Paragraph Executive Diagnosis + 5-Dimension Risk Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Exactly 3 Paragraphs for Non-Accountants */}
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="pb-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Resumo Técnico Executivo
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Diagnóstico gerencial em 3 parágrafos objetivos — escrito para diretoria e
              tomadores de decisão sem jargão excessivo.
            </p>
          </div>

          <div className="mt-6 space-y-6">
            {paragraphs.map((item, idx) => (
              <div
                key={item.index}
                className={idx > 0 ? 'pt-6 border-t border-slate-100' : ''}
              >
                <h3 className="text-sm font-semibold text-[#0F172A] flex items-baseline gap-2.5">
                  <span className="font-mono text-xs text-slate-400">{item.index}.</span>
                  <span>{item.title}</span>
                </h3>
                <p className="mt-2.5 text-[15px] leading-7 text-slate-700">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </article>

        {/* Right: 5-Dimension Risk Classification Panel */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Painel de Classificação de Riscos
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Severidade avaliada em 5 dimensões: Baixo · Moderado · Elevado · Crítico.
            </p>
          </div>

          <div className="mt-5 divide-y divide-slate-100">
            {mapaRiscos.map((risco) => {
              const style = getRiskStyle(risco.nivel);
              const StatusIcon = style.Icon;
              return (
                <div key={risco.dimensao} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      Risco {risco.dimensao === 'Operacional' || risco.dimensao === 'Patrimonial' ? risco.dimensao : `de ${risco.dimensao}`}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      {risco.nivel}
                    </span>
                  </div>

                  {/* Subtle Severity Gauge */}
                  <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${style.barWidth} ${style.barColor}`} />
                  </div>

                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {risco.justificativa}
                  </p>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Executive Conclusion Board (4 Structured Decision Pillars) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="pb-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Quadro de Conclusão Executiva
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Síntese decisória separando diagnóstico atual, gargalo estrutural e prioridade imediata.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Briefcase className="w-3.5 h-3.5 text-[#0F172A]" />
              <span>Situação Atual</span>
            </div>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {conclusaoExecutiva.situacaoAtual}
            </p>
          </div>

          <div className="space-y-2 md:border-l md:border-slate-100 md:pl-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706]">
              <Activity className="w-3.5 h-3.5" />
              <span>Principal Problema</span>
            </div>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {conclusaoExecutiva.principalProblema}
            </p>
          </div>

          <div className="space-y-2 lg:border-l lg:border-slate-100 lg:pl-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#DC2626]">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Principal Risco</span>
            </div>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {conclusaoExecutiva.principalRisco}
            </p>
          </div>

          <div className="space-y-2 md:border-l md:border-slate-100 md:pl-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
              <Target className="w-3.5 h-3.5" />
              <span>Prioridade de Correção</span>
            </div>
            <p className="text-sm font-medium text-[#0F172A] leading-relaxed">
              {conclusaoExecutiva.prioridadeCorrecao}
            </p>
          </div>
        </div>

        {/* Recommended Additional Information (Step 10 of Methodology) */}
        {auditoria.informacoesAdicionaisRecomendadas.length > 0 && (
          <div className="mt-7 pt-5 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
              Informações adicionais recomendadas para aprofundamento (Notas Explicativas / DFC)
            </h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 list-disc list-inside">
              {auditoria.informacoesAdicionaisRecomendadas.map((info, idx) => (
                <li key={idx}>{info}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
