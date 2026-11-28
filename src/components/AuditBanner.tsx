import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Table2,
} from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';
import { formatMoney } from '../utils/formatters';
import { exportToDocx, exportToPdf, exportToPptx } from '../utils/exporters';

interface AuditBannerProps {
  analysis: FinancialAnalysisResult;
  onOpenStatements: () => void;
}

export const AuditBanner: React.FC<AuditBannerProps> = ({
  analysis,
  onOpenStatements,
}) => {
  const { auditoriaDados, saldosBalanco, saldosDre } = analysis;
  const hasAlerts = auditoriaDados.alertasDadosAusentes.length > 0;
  const unit = auditoriaDados.moedaUnidade || 'R$ mil';

  const [menuOpen, setMenuOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'pptx' | 'docx' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleExport = async (format: 'pdf' | 'pptx' | 'docx') => {
    setMenuOpen(false);
    setExportError(null);
    setExportingFormat(format);
    try {
      if (format === 'pdf') {
        await exportToPdf(analysis);
      } else if (format === 'pptx') {
        await exportToPptx(analysis);
      } else {
        await exportToDocx(analysis);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o arquivo de exportação.';
      setExportError(msg);
    } finally {
      setExportingFormat(null);
    }
  };

  const periodoLabel = auditoriaDados.periodoAnterior
    ? `${auditoriaDados.periodoAtual} vs. ${auditoriaDados.periodoAnterior}`
    : auditoriaDados.periodoAtual;

  return (
    <section
      aria-label="Conferência de dados extraídos"
      className="border-b border-[#E2E8F0] bg-white"
    >
      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-lg font-bold text-[#0F172A] sm:text-xl">
                {auditoriaDados.empresa}
              </h1>
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-sm font-medium text-slate-600">
                Exercício {periodoLabel}
              </span>
              {auditoriaDados.cnpj && (
                <>
                  <span className="text-xs text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-tabular text-xs text-slate-500">
                    CNPJ {auditoriaDados.cnpj}
                  </span>
                </>
              )}
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500">Unidade: {unit}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {hasAlerts ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#D97706]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Qualidade dos dados: {auditoriaDados.qualidadeDados} ({auditoriaDados.alertasDadosAusentes.length}{' '}
                  {auditoriaDados.alertasDadosAusentes.length === 1
                    ? 'ressalva de extração'
                    : 'ressalvas de extração'}
                  )
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#059669]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Auditoria de extração: Dados completos ({auditoriaDados.qualidadeDados})
                </span>
              )}

              {analysis._meta?.fallbackActivated && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-slate-600">
                    Contingência {analysis._meta.providerLabel || analysis._meta.provider} ({analysis._meta.model})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="grid grid-cols-3 gap-5 sm:gap-7">
              <div>
                <p className="text-xs text-slate-500">Ativo Total</p>
                <p className="font-mono-tabular text-sm font-semibold text-[#0F172A] sm:text-base">
                  {formatMoney(saldosBalanco.ativoTotal.atual, unit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Receita Líquida</p>
                <p className="font-mono-tabular text-sm font-semibold text-[#0F172A] sm:text-base">
                  {formatMoney(saldosDre.receitaLiquida.atual, unit)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Lucro Líquido</p>
                <p
                  className={`font-mono-tabular text-sm font-semibold sm:text-base ${
                    (saldosDre.lucroLiquido.atual ?? 0) < 0
                      ? 'text-[#DC2626]'
                      : 'text-[#059669]'
                  }`}
                >
                  {formatMoney(saldosDre.lucroLiquido.atual, unit)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenStatements}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:border-slate-300 hover:bg-slate-100"
              >
                <Table2 className="h-3.5 w-3.5 text-slate-600" />
                Conferir AH / AV
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  disabled={exportingFormat !== null}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F172A] bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                >
                  {exportingFormat !== null ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {exportingFormat === 'pdf'
                        ? 'Gerando PDF...'
                        : exportingFormat === 'pptx'
                          ? 'Gerando PPTX...'
                          : 'Gerando Word...'}
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      Exportar
                      <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
                    </>
                  )}
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    aria-label="Opções de exportação"
                    className="absolute right-0 z-40 mt-2 w-68 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleExport('pdf')}
                      className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Exportar Relatório (PDF)
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Documento A4 completo com diagnóstico, indicadores e AH/AV
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleExport('pptx')}
                      className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <Presentation className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Exportar Apresentação (PowerPoint)
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Deck executivo de 6 slides (.pptx) pronto para reunião com cliente
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleExport('docx')}
                      className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Exportar Parecer Editável (Word)
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Documento .docx editável com textos, indicadores e tabelas AH/AV
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-[#DC2626]"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        {hasAlerts && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-xs font-semibold text-amber-900">
              Limitações identificadas na demonstração enviada:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-amber-800">
              {auditoriaDados.alertasDadosAusentes.map((alerta, idx) => (
                <li key={idx}>{alerta}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
