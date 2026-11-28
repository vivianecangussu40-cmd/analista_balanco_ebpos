import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  ArrowRight,
  AlertCircle,
  Loader2,
  BarChart3,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

interface UploadViewProps {
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  isLoading: boolean;
  loadingStage: string;
  error: string | null;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.xlsx', '.xls', '.csv', '.docx'];

export const UploadView: React.FC<UploadViewProps> = ({
  onFileSelected,
  onLoadSample,
  isLoading,
  loadingStage,
  error,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || isLoading) return;
    const file = files[0];
    onFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        {/* Left column: Editorial Framing + Pillars */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium tracking-wide text-slate-500">
              Metodologia Assaf Neto · CPC 00 / CPC 26
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl [text-wrap:balance]">
              Análise fundamentalista de demonstrações contábeis em segundos
            </h1>
            <p className="text-base leading-relaxed text-slate-600">
              Faça o upload de Balanços Patrimoniais, DREs ou Balancetes para extrair
              indicadores auditados, diagnóstico executivo sem jargões e simulações
              dinâmicas de estresse financeiro.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            <div className="flex items-start gap-3.5 py-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Rigor na auditoria de dados
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Contas ausentes são sinalizadas explicitamente. Nenhum indicador é estimado
                  quando faltam dados contábeis essenciais.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4">
              <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F172A]" />
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Memória de cálculo transparente
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Cada índice de liquidez, estrutura de capital e rentabilidade exibe sua
                  fórmula e substituição numérica exata.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4">
              <SlidersHorizontal className="mt-0.5 h-5 w-5 shrink-0 text-[#0F172A]" />
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Simulador de sensibilidade em tempo real
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Teste choques na receita, inflação de custos fixos, variação da Selic/CDI e
                  amortização de dívidas instantaneamente.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Smart Dropzone Card */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isLoading && inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              aria-label="Área de envio de demonstrações financeiras"
              className={`group relative flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-[#0F172A] bg-slate-50'
                  : 'border-slate-300 bg-[#F8FAFC]/60 hover:border-slate-400 hover:bg-slate-50'
              } ${isLoading ? 'pointer-events-none opacity-80' : ''}`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS.join(',')}
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {isLoading ? (
                <div className="flex flex-col items-center space-y-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white">
                    <Loader2 className="h-6 w-6 animate-spin text-[#0F172A]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-[#0F172A]">
                      Processando demonstração financeira
                    </p>
                    <p className="text-sm text-slate-600">{loadingStage}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F172A] transition-transform duration-150 group-hover:-translate-y-0.5">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-base font-semibold text-[#0F172A]">
                      Arraste e solte o balanço ou clique para selecionar
                    </p>
                    <p className="text-sm text-slate-500">
                      Aceita Balanço Patrimonial, DRE ou Balancete consolidado
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      PDF (multimodal)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
                      Excel (.xlsx, .xls, .csv)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      Word (.docx)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Não foi possível concluir a análise</p>
                  <p className="mt-0.5 text-red-700">{error}</p>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">
                  Demonstração pronta para aula ou apresentação?
                </p>
                <p className="text-xs text-slate-500">
                  Metalúrgica Bandeirantes S.A. · Exercícios 2024 vs. 2025 (R$ mil)
                </p>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={onLoadSample}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:opacity-50"
              >
                Carregar Balanço de Exemplo
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
