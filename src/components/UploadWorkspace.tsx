import React, { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  Download,
  AlertCircle,
  Loader2,
  ArrowRight,
  SlidersHorizontal,
  ClipboardPaste,
} from 'lucide-react';
import { parseFinancialFile, type ParsedUploadPayload } from '../utils/fileParser';
import { downloadSampleExcelFile } from '../data/sampleBalanceSheet';
import type { AIConfig } from '../types/financial';

interface UploadWorkspaceProps {
  onSubmitDocument: (payload: ParsedUploadPayload) => void;
  onLoadSample: () => void;
  onOpenAIConfig: () => void;
  isLoading: boolean;
  loadingStage: string;
  errorMessage: string | null;
  aiConfig: AIConfig;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onSubmitDocument,
  onLoadSample,
  onOpenAIConfig,
  isLoading,
  loadingStage,
  errorMessage,
  aiConfig,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState('');

  const handleFile = async (file: File) => {
    setLocalError(null);
    try {
      const parsed = await parseFinancialFile(file);
      onSubmitDocument(parsed);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erro ao ler o arquivo enviado.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isLoading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  };

  const handlePasteSubmit = () => {
    setLocalError(null);
    const trimmed = pastedText.trim();
    if (trimmed.length < 40) {
      setLocalError('Cole ao menos os saldos principais do Balanço Patrimonial ou DRE.');
      return;
    }
    onSubmitDocument({
      fileName: 'Demonstrativo_Colado_Manual.txt',
      fileType: 'text',
      fileSizeBytes: new Blob([trimmed]).size,
      textContent: trimmed,
      previewSummary: `${trimmed.length.toLocaleString('pt-BR')} caracteres colados manualmente.`,
    });
  };

  const activeError = localError || errorMessage;

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Executive Hero Header */}
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
          <span>Metodologia Assaf Neto</span>
          <span aria-hidden="true">·</span>
          <span>Normas CPC 00 &amp; CPC 26</span>
          <span aria-hidden="true">·</span>
          <span>Modelos DuPont e Fleuriet</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-tight">
          Diagnóstico fundamentalista de demonstrações contábeis em segundos.
        </h1>

        <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
          Envie o Balanço Patrimonial, DRE ou Balancete da empresa. O motor analítico valida a
          suficiência dos dados, executa análise horizontal e vertical, calcula 13 indicadores com
          memória de cálculo transparente e habilita simulações de sensibilidade em tempo real.
        </p>
      </div>

      {/* Main Workspace Split Grid */}
      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Dominant Focal Anchor: Smart Upload Area */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-9 h-9 text-[#0F172A] animate-spin mb-5" />
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Executando pipeline contábil de 8 etapas
              </h2>
              <p className="mt-2 text-sm text-slate-500 max-w-md">{loadingStage}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400 font-mono">
                <span>Motor primário: {aiConfig.primaryModel}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Fallback OpenRouter:{' '}
                  {aiConfig.openRouter.enabled ? aiConfig.openRouter.model : 'Desativado'}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl px-6 py-12 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[#0F172A] bg-slate-50'
                    : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv,.docx,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-[#0F172A] mb-4">
                  <Upload className="w-5 h-5" />
                </div>

                <h2 className="text-base font-semibold text-[#0F172A]">
                  Arraste sua demonstração financeira ou clique para selecionar
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Suporta <span className="font-mono text-slate-700">.pdf</span> (leitura multimodal
                  nativa), <span className="font-mono text-slate-700">.xlsx</span>,{' '}
                  <span className="font-mono text-slate-700">.xls</span>,{' '}
                  <span className="font-mono text-slate-700">.csv</span> e{' '}
                  <span className="font-mono text-slate-700">.docx</span> (até 15 MB).
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    PDF / DOCX
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                    Excel / CSV (SheetJS)
                  </span>
                </div>
              </div>

              {/* Action Strip below Dropzone */}
              <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onLoadSample}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Carregar Balanço de Exemplo
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadSampleExcelFile()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-slate-500" />
                    Baixar Exemplo (.xlsx)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPasteBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] transition-colors cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  {showPasteBox ? 'Ocultar colagem manual' : 'Colar texto / tabela'}
                </button>
              </div>

              {/* Optional Raw Text Paste Area */}
              {showPasteBox && (
                <div className="mt-5 pt-5 border-t border-slate-100">
                  <label
                    htmlFor="manual-statement-input"
                    className="block text-xs font-semibold text-slate-700 mb-2"
                  >
                    Cole o Balanço Patrimonial e a DRE em formato texto ou tabela
                  </label>
                  <textarea
                    id="manual-statement-input"
                    rows={6}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Ex: Ativo Circulante 2025: R$ 21.850.000 | Passivo Circulante 2025: R$ 18.100.000 | Receita Líquida 2025: R$ 48.600.000..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:border-slate-400 focus:outline-none"
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={handlePasteSubmit}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Analisar Texto Colado
                    </button>
                  </div>
                </div>
              )}

              {/* Error Alert with Direct Action to AI Fallback */}
              {activeError && (
                <div
                  role="alert"
                  className="mt-6 rounded-lg border border-red-200 bg-red-50/70 p-4 flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#DC2626]">
                      Não foi possível concluir a análise
                    </p>
                    <p className="mt-1 text-xs text-red-800 leading-relaxed">{activeError}</p>
                    <button
                      type="button"
                      onClick={onOpenAIConfig}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] underline underline-offset-4 hover:text-slate-700 cursor-pointer"
                    >
                      Configurar camada de Fallback OpenRouter
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Column: Analytical Scope & AI Layer Summary */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Rigor contábil e arquitetura do diagnóstico
            </h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Diferenciamos estritamente fato numérico de interpretação gerencial. Contas ausentes
              são auditadas sem estimativas arbitrárias.
            </p>

            <dl className="mt-5 pt-5 border-t border-slate-100 space-y-3.5 text-xs">
              <div>
                <dt className="font-semibold text-[#0F172A]">01. Resumo Executivo (3 Parágrafos)</dt>
                <dd className="text-slate-500 mt-0.5">
                  Diagnóstico claro para diretoria, mapa de 5 riscos e prioridade imediata.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#0F172A]">02. 13 Indicadores + Memória de Cálculo</dt>
                <dd className="text-slate-500 mt-0.5">
                  Liquidez, Estrutura de Capital e Rentabilidade com fórmula e substituição exata.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#0F172A]">03. Destaques &amp; Fragilidades</dt>
                <dd className="text-slate-500 mt-0.5">
                  Alavancas de valor e pontos críticos com variação AH/AV e plano de ação.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#0F172A]">04. Simulador de Sensibilidade</dt>
                <dd className="text-slate-500 mt-0.5">
                  Projeção instantânea de receita, inflação fixa, choque de CDI e cobertura de juros.
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">Camada de IA &amp; Resiliência</h3>
              <SlidersHorizontal className="w-4 h-4 text-slate-400" />
            </div>

            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Motor Primário</span>
                <span className="font-mono font-medium text-[#0F172A]">{aiConfig.primaryModel}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Fallback OpenRouter</span>
                <span
                  className={`font-medium ${
                    aiConfig.openRouter.enabled ? 'text-[#059669]' : 'text-slate-500'
                  }`}
                >
                  {aiConfig.openRouter.enabled ? 'Ativo' : 'Desativado'}
                </span>
              </div>
              {aiConfig.openRouter.enabled && (
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Modelo Secundário</span>
                  <span className="font-mono text-slate-700 truncate max-w-[180px]">
                    {aiConfig.openRouter.model}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenAIConfig}
              className="mt-4 w-full px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Configurar Fallback OpenRouter
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
};
