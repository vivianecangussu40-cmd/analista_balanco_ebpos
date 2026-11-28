import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { FinancialAnalysisResult } from '../types/financial';
import { formatMoney, formatPercent } from '../utils/formatters';

interface StatementsModalProps {
  analysis: FinancialAnalysisResult;
  onClose: () => void;
}

export const StatementsModal: React.FC<StatementsModalProps> = ({
  analysis,
  onClose,
}) => {
  const [view, setView] = useState<'balanco' | 'dre'>('balanco');
  const { auditoriaDados, linhasBalanco, linhasDre } = analysis;
  const rows = view === 'balanco' ? linhasBalanco : linhasDre;
  const unit = auditoriaDados.moedaUnidade || 'R$ mil';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Demonstrativos estruturados com Análise Horizontal e Vertical"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Demonstrativo Estruturado — Análise Horizontal e Vertical
            </h2>
            <p className="text-xs text-slate-500">
              {auditoriaDados.empresa} · Valores em {unit}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setView('balanco')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === 'balanco'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Balanço Patrimonial
              </button>
              <button
                type="button"
                onClick={() => setView('dre')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === 'dre'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                DRE
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar demonstrativo"
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-6 py-4">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4">Conta Contábil</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  {auditoriaDados.periodoAtual}
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">AV %</th>
                {auditoriaDados.periodoAnterior && (
                  <>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">
                      {auditoriaDados.periodoAnterior}
                    </th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">AV Ant. %</th>
                    <th className="pl-3 py-2.5 text-right whitespace-nowrap">AH %</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => {
                const isTotal =
                  row.grupo === 'Totais' ||
                  row.conta.toLowerCase().includes('total') ||
                  row.conta.toLowerCase().includes('lucro líquido') ||
                  row.conta.toLowerCase().includes('lucro bruto') ||
                  row.conta.toLowerCase().includes('ebit');

                return (
                  <tr
                    key={`${row.conta}-${idx}`}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      isTotal ? 'bg-slate-50/60 font-semibold text-[#0F172A]' : 'text-slate-700'
                    }`}
                  >
                    <td className="py-2.5 pr-4">{row.conta}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right whitespace-nowrap">
                      {formatMoney(row.valorAtual, unit)}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-slate-500 whitespace-nowrap">
                      {formatPercent(row.avAtualPercent, 1)}
                    </td>
                    {auditoriaDados.periodoAnterior && (
                      <>
                        <td className="font-mono-tabular px-3 py-2.5 text-right whitespace-nowrap">
                          {formatMoney(row.valorAnterior, unit)}
                        </td>
                        <td className="font-mono-tabular px-3 py-2.5 text-right text-slate-500 whitespace-nowrap">
                          {formatPercent(row.avAnteriorPercent, 1)}
                        </td>
                        <td
                          className={`font-mono-tabular pl-3 py-2.5 text-right whitespace-nowrap ${
                            row.ahPercent === null
                              ? 'text-slate-400'
                              : row.ahPercent > 0
                                ? 'text-[#059669]'
                                : row.ahPercent < 0
                                  ? 'text-[#DC2626]'
                                  : 'text-slate-500'
                          }`}
                        >
                          {formatPercent(row.ahPercent, 2, true)}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-200 bg-[#F8FAFC] px-6 py-3 text-xs text-slate-500">
          {auditoriaDados.observacoesMetodologicas}
        </div>
      </div>
    </div>
  );
};
