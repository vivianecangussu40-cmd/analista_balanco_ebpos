import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { TopBar, type WorkspaceView } from './components/TopBar';
import { UploadWorkspace } from './components/UploadWorkspace';
import { AuditStrip } from './components/AuditStrip';
import { TabExecutiveSummary } from './components/TabExecutiveSummary';
import { TabIndicators } from './components/TabIndicators';
import { TabHighlightsAttention } from './components/TabHighlightsAttention';
import { TabSimulator } from './components/TabSimulator';
import { TabAIFallback } from './components/TabAIFallback';
import {
  SAMPLE_COMPANY_FILENAME,
  SAMPLE_FINANCIAL_STATEMENT_TEXT,
} from './data/sampleBalanceSheet';
import type { ParsedUploadPayload } from './utils/fileParser';
import type {
  AIConfig,
  AIExecutionMeta,
  ExecutionLogEntry,
  FinancialAnalysisResult,
  ServerHealthStatus,
} from './types/financial';

type ReportTab = 'resumo' | 'indicadores' | 'destaques' | 'simulador' | 'fallback';

const INITIAL_AI_CONFIG: AIConfig = {
  primaryModel: 'gemini-4-hydrogen',
  thinkingLevel: 'LOW',
  openRouter: {
    enabled: false,
    apiKey: '',
    model: 'anthropic/claude-3.5-sonnet',
    temperature: 0.1,
    simulatePrimaryFailure: false,
  },
};

const LOADING_STAGES = [
  'Etapas 1–3 · Confirmando saldos principais e verificando suficiência contábil...',
  'Etapas 4–5 · Estruturando Balanço/DRE e calculando AH, AV e 13 indicadores...',
  'Etapas 6–8 · Classificando riscos nas 5 dimensões e redigindo diagnóstico executivo...',
];

export default function App() {
  const [view, setView] = useState<WorkspaceView>('upload');
  const [activeTab, setActiveTab] = useState<ReportTab>('resumo');
  const [aiConfig, setAiConfig] = useState<AIConfig>(INITIAL_AI_CONFIG);
  const [health, setHealth] = useState<ServerHealthStatus | null>(null);

  const [lastPayload, setLastPayload] = useState<ParsedUploadPayload | null>(null);
  const [analysis, setAnalysis] = useState<FinancialAnalysisResult | null>(null);
  const [meta, setMeta] = useState<AIExecutionMeta | null>(null);
  const [executionLogs, setExecutionLogs] = useState<ExecutionLogEntry[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stageIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ServerHealthStatus | null) => {
        if (data) setHealth(data);
      })
      .catch(() => {
        // Silent fallback if health endpoint is momentarily unreachable
      });
  }, []);

  useEffect(() => {
    if (isLoading) {
      setLoadingStageIdx(0);
      stageIntervalRef.current = window.setInterval(() => {
        setLoadingStageIdx((prev) => (prev + 1) % LOADING_STAGES.length);
      }, 3200);
    } else if (stageIntervalRef.current !== null) {
      window.clearInterval(stageIntervalRef.current);
      stageIntervalRef.current = null;
    }

    return () => {
      if (stageIntervalRef.current !== null) {
        window.clearInterval(stageIntervalRef.current);
      }
    };
  }, [isLoading]);

  const runAnalysis = async (payload: ParsedUploadPayload) => {
    setIsLoading(true);
    setErrorMessage(null);
    setLastPayload(payload);
    setView('upload');

    const startedAt = Date.now();

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: payload.fileName,
          textContent: payload.textContent,
          pdfBase64: payload.pdfBase64,
          primaryModel: aiConfig.primaryModel,
          thinkingLevel: aiConfig.thinkingLevel,
          openRouter: aiConfig.openRouter,
        }),
      });

      const rawText = await response.text();
      let data: {
        error?: string;
        analysis?: FinancialAnalysisResult;
        meta?: AIExecutionMeta;
      };
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          `O servidor retornou uma resposta inesperada (HTTP ${response.status}). Tente novamente em instantes.`
        );
      }

      if (!response.ok || !data.analysis || !data.meta) {
        throw new Error(data.error || 'Falha ao processar a demonstração financeira.');
      }

      const resultAnalysis = data.analysis;
      const resultMeta = data.meta;

      setAnalysis(resultAnalysis);
      setMeta(resultMeta);
      setActiveTab('resumo');
      setView('report');

      setExecutionLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: resultMeta.timestamp,
          fileName: payload.fileName,
          provider: resultMeta.provider,
          model: resultMeta.model,
          fallbackUsed: resultMeta.fallbackUsed,
          primaryError: resultMeta.primaryError,
          durationMs: resultMeta.durationMs,
          status: 'sucesso',
        },
        ...prev,
      ]);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao comunicar com o servidor de análise.';
      setErrorMessage(msg);

      setExecutionLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          fileName: payload.fileName,
          provider: aiConfig.openRouter.enabled ? 'openrouter' : 'gemini',
          model: aiConfig.openRouter.enabled
            ? aiConfig.openRouter.model
            : aiConfig.primaryModel,
          fallbackUsed: aiConfig.openRouter.enabled,
          durationMs: Date.now() - startedAt,
          status: 'erro',
          errorMessage: msg,
        },
        ...prev,
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = () => {
    const samplePayload: ParsedUploadPayload = {
      fileName: SAMPLE_COMPANY_FILENAME,
      fileType: 'spreadsheet',
      fileSizeBytes: new Blob([SAMPLE_FINANCIAL_STATEMENT_TEXT]).size,
      textContent: SAMPLE_FINANCIAL_STATEMENT_TEXT,
      previewSummary: 'Metalúrgica e Distribuidora Vale do Sul S.A. (2024 vs. 2025)',
    };
    void runAnalysis(samplePayload);
  };

  const handleResetReport = () => {
    setErrorMessage(null);
    setView('upload');
  };

  const handleNavigate = (nextView: WorkspaceView) => {
    setView(nextView);
    if (nextView === 'report' && activeTab === 'fallback') {
      setActiveTab('resumo');
    }
  };

  const reportTabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'resumo', label: 'Resumo Executivo' },
    { id: 'indicadores', label: 'Indicadores Fundamentalistas' },
    { id: 'destaques', label: 'Destaques & Atenção' },
    { id: 'simulador', label: 'Simulador de Projeções' },
    { id: 'fallback', label: 'Camada IA & Fallback' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        currentView={view}
        hasReport={Boolean(analysis)}
        onNavigate={handleNavigate}
        onLoadSample={handleLoadSample}
        onResetReport={handleResetReport}
        isLoading={isLoading}
      />

      <div className="flex-1">
        {view === 'upload' && (
          <UploadWorkspace
            onSubmitDocument={(payload) => void runAnalysis(payload)}
            onLoadSample={handleLoadSample}
            onOpenAIConfig={() => setView('ai-config')}
            isLoading={isLoading}
            loadingStage={LOADING_STAGES[loadingStageIdx]}
            errorMessage={errorMessage}
            aiConfig={aiConfig}
          />
        )}

        {view === 'ai-config' && (
          <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
            <TabAIFallback
              config={aiConfig}
              onChange={setAiConfig}
              health={health}
              executionLogs={executionLogs}
            />
          </main>
        )}

        {view === 'report' && analysis && meta && (
          <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
            {/* Top Audit & Data Verification Strip */}
            <AuditStrip
              analysis={analysis}
              meta={meta}
              fileName={lastPayload?.fileName || 'Demonstrativo Contábil'}
            />

            {/* 4 Analytical Tabs + AI Fallback Tab + Re-run button */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div
                role="tablist"
                aria-label="Seções do diagnóstico financeiro"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
              >
                {reportTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {lastPayload && (
                <button
                  type="button"
                  onClick={() => void runAnalysis(lastPayload)}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-[#0F172A] bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reanalisar com configuração atual
                </button>
              )}
            </div>

            {/* Tab Viewport */}
            <div className="pt-1">
              {activeTab === 'resumo' && <TabExecutiveSummary analysis={analysis} />}
              {activeTab === 'indicadores' && <TabIndicators analysis={analysis} />}
              {activeTab === 'destaques' && <TabHighlightsAttention analysis={analysis} />}
              {activeTab === 'simulador' && <TabSimulator analysis={analysis} />}
              {activeTab === 'fallback' && (
                <TabAIFallback
                  config={aiConfig}
                  onChange={setAiConfig}
                  health={health}
                  executionLogs={executionLogs}
                />
              )}
            </div>
          </main>
        )}
      </div>

      {/* Quiet Executive Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            FinSight Contábil AI · Metodologia Fundamentalista (Assaf Neto · CPC 00 &amp; CPC 26)
          </span>
          <span>
            Confidencialidade estrita: dados contábeis permanecem apenas na sessão ativa.
          </span>
        </div>
      </footer>
    </div>
  );
}
