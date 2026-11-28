import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import type { AIExecutionMeta, FinancialAnalysisResult } from '../types/financial';
import {
  calcHorizontalVariation,
  formatCurrencyBRL,
  formatPercent,
} from '../utils/formatters';

interface AuditStripProps {
  analysis: FinancialAnalysisResult;
  meta: AIExecutionMeta;
  fileName: string;
}

export const AuditStrip: React.FC<AuditStripProps> = ({ analysis, meta, fileName }) => {
  const [expanded, setExpanded] = useState(false);

  const { auditoria, balancoAtual, balancoAnterior, dreAtual, dreAnterior } = analysis;

  const ativoVar = calcHorizontalVariation(
    balancoAtual.ativoTotal,
    balancoAnterior?.ativoTotal
  );
  const receitaVar = calcHorizontalVariation(
    dreAtual.receitaLiquida,
    dreAnterior?.receitaLiquida
  );
  const lucroVar = calcHorizontalVariation(
    dreAtual.lucroLiquido,
    dreAnterior?.lucroLiquido
  );

  const hasAlerts = auditoria.alertasDadosAusentes.length > 0;

  return (
    <section
      aria-label="Conferência de dados extraídos"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Subtle Failover Notice when OpenRouter Fallback answered */}
      {meta.fallbackUsed && (
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>
              <strong>Failover automático executado:</strong> análise concluída com fluidez pela IA
              secundária OpenRouter (<span className="font-mono">{meta.model}</span>) após falha do
              motor primário.
            </span>
          </div>
          <span className="font-mono text-[11px] text-amber-800">
            {(meta.durationMs / 1000).toFixed(1)}s
          </span>
        </div>
      )}

      {/* Main Audit Strip Row */}
      <div className="p-5 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Company & Period Identity */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{auditoria.setorEstimado}</span>
              <span aria-hidden="true">·</span>
              <span>
                {auditoria.periodoAnterior
                  ? `${auditoria.periodoAnterior} vs. ${auditoria.periodoAtual}`
                  : auditoria.periodoAtual}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[220px]">{fileName}</span>
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] truncate">
              {auditoria.empresa}
            </h1>
          </div>

          {/* 3 Headline Extracted KPIs + Audit Toggle */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            <div>
              <p className="text-xs text-slate-500">Ativo Total</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-[#0F172A]">
                  {formatCurrencyBRL(balancoAtual.ativoTotal, true)}
                </span>
                {ativoVar !== null && (
                  <span
                    className={`text-xs font-mono tabular-nums font-medium ${
                      ativoVar >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatPercent(ativoVar, true)}
                  </span>
                )}
              </div>
            </div>

            <div className="hidden sm:block w-px h-8 bg-slate-200" aria-hidden="true" />

            <div>
              <p className="text-xs text-slate-500">Receita Líquida</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-[#0F172A]">
                  {formatCurrencyBRL(dreAtual.receitaLiquida, true)}
                </span>
                {receitaVar !== null && (
                  <span
                    className={`text-xs font-mono tabular-nums font-medium ${
                      receitaVar >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatPercent(receitaVar, true)}
                  </span>
                )}
              </div>
            </div>

            <div className="hidden sm:block w-px h-8 bg-slate-200" aria-hidden="true" />

            <div>
              <p className="text-xs text-slate-500">Lucro Líquido</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span
                  className={`text-base sm:text-lg font-semibold font-mono tabular-nums ${
                    (dreAtual.lucroLiquido ?? 0) < 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
                  }`}
                >
                  {formatCurrencyBRL(dreAtual.lucroLiquido, true)}
                </span>
                {lucroVar !== null && (
                  <span
                    className={`text-xs font-mono tabular-nums font-medium ${
                      lucroVar >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                    }`}
                  >
                    {formatPercent(lucroVar, true)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Confirmation & Sufficiency Row */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                hasAlerts || auditoria.suficienciaDados !== 'Completa'
                  ? 'text-[#D97706]'
                  : 'text-[#059669]'
              }`}
            >
              {hasAlerts || auditoria.suficienciaDados !== 'Completa' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              Suficiência: {auditoria.suficienciaDados}
              {hasAlerts &&
                ` (${auditoria.alertasDadosAusentes.length} alerta${
                  auditoria.alertasDadosAusentes.length > 1 ? 's' : ''
                })`}
            </span>

            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>

            <span className="text-slate-500">Escala: {auditoria.escalaOriginal}</span>

            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>

            <span className="text-slate-500 hidden sm:inline font-mono">
              {meta.provider === 'gemini' ? 'Gemini' : 'OpenRouter'} ({meta.model})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
          >
            {expanded ? 'Ocultar auditoria de extração' : 'Conferir leitura & alertas'}
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Data Verification & Missing Accounts Panel */}
      {expanded && (
        <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-200 space-y-4 text-xs">
          <div>
            <p className="font-semibold text-[#0F172A] mb-1">Confirmação de Leitura Contábil</p>
            <p className="text-slate-600 leading-relaxed">{auditoria.confirmacaoLeitura}</p>
          </div>

          {hasAlerts && (
            <div className="pt-3 border-t border-slate-200/80">
              <p className="font-semibold text-[#D97706] mb-1.5">
                Alertas de Dados Ausentes ou Limitações Detectadas
              </p>
              <ul className="space-y-1 text-slate-700 list-disc list-inside">
                {auditoria.alertasDadosAusentes.map((alerta, i) => (
                  <li key={i}>{alerta}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
            <div>
              <span className="block font-sans text-[11px] text-slate-500">Ativo Circulante</span>
              <span className="font-medium text-[#0F172A]">
                {formatCurrencyBRL(balancoAtual.ativoCirculante)}
              </span>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-slate-500">Passivo Circulante</span>
              <span className="font-medium text-[#0F172A]">
                {formatCurrencyBRL(balancoAtual.passivoCirculante)}
              </span>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-slate-500">Dívida Onerosa Bruta</span>
              <span className="font-medium text-[#0F172A]">
                {formatCurrencyBRL(balancoAtual.dividaOnerosaBruta)}
              </span>
            </div>
            <div>
              <span className="block font-sans text-[11px] text-slate-500">Patrimônio Líquido</span>
              <span className="font-medium text-[#0F172A]">
                {formatCurrencyBRL(balancoAtual.patrimonioLiquido)}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
