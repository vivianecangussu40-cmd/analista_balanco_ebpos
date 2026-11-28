import { useEffect, useState } from 'react';
import { UploadView } from './components/UploadView';
import { AuditBanner } from './components/AuditBanner';
import { TabResumoExecutivo } from './components/TabResumoExecutivo';
import { TabIndicadores } from './components/TabIndicadores';
import { TabDestaquesAtencao } from './components/TabDestaquesAtencao';
import { TabSimulador } from './components/TabSimulador';
import { TabFallbackConfig } from './components/TabFallbackConfig';
import { StatementsModal } from './components/StatementsModal';
import { parseFinancialFile } from './utils/fileParser';
import { SAMPLE_COMPANY_ANALYSIS } from './data/sampleStatement';
import type {
  ActiveTab,
  AIProviderType,
  FallbackProviderEntry,
  FallbackSettings,
  FinancialAnalysisResult,
} from './types/financial';

const ANALYSIS_TABS: Array<{ id: ActiveTab; label: string; shortLabel: string }> = [
  { id: 'resumo', label: 'Resumo Executivo', shortLabel: 'Resumo' },
  { id: 'indicadores', label: 'Indicadores', shortLabel: 'Indicadores' },
  { id: 'destaques', label: 'Destaques & Riscos', shortLabel: 'Destaques' },
  { id: 'simulador', label: 'Simulador', shortLabel: 'Simulador' },
  { id: 'fallback', label: 'Fallback IA', shortLabel: 'Fallback IA' },
];

const FALLBACK_PREFS_KEY = 'finsight_multi_ai_fallback_prefs_v2';

const DEFAULT_PROVIDER: FallbackProviderEntry = {
  id: 'default-openrouter',
  label: 'OpenRouter Principal',
  provider: 'openrouter',
  model: 'openai/gpt-4.1',
  apiKey: '',
  enabled: true,
};

function loadNonSecretFallbackSettings(): FallbackSettings {
  try {
    const raw = localStorage.getItem(FALLBACK_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<{
        globalEnabled: boolean;
        timeoutSeconds: number;
        simulatePrimaryFailure: boolean;
        providers: Array<Omit<FallbackProviderEntry, 'apiKey'>>;
      }>;
      const providers: FallbackProviderEntry[] = Array.isArray(parsed.providers)
        ? parsed.providers.map((p, idx) => ({
            id: p.id || `fb-${idx}`,
            label: p.label || 'IA Secundária',
            provider: p.provider || 'openrouter',
            model: p.model || 'openai/gpt-4.1',
            customEndpoint: p.customEndpoint,
            enabled: typeof p.enabled === 'boolean' ? p.enabled : true,
            apiKey: '',
          }))
        : [DEFAULT_PROVIDER];

      return {
        globalEnabled:
          typeof parsed.globalEnabled === 'boolean' ? parsed.globalEnabled : true,
        timeoutSeconds:
          typeof parsed.timeoutSeconds === 'number'
            ? Math.min(90, Math.max(15, parsed.timeoutSeconds))
            : 45,
        simulatePrimaryFailure: Boolean(parsed.simulatePrimaryFailure),
        providers,
      };
    }
  } catch {
    // ignore storage read issues
  }
  return {
    globalEnabled: true,
    timeoutSeconds: 45,
    simulatePrimaryFailure: false,
    providers: [DEFAULT_PROVIDER],
  };
}

const INITIAL_SERVER_KEYS: Record<AIProviderType, boolean> = {
  openrouter: false,
  openai: false,
  anthropic: false,
  groq: false,
  deepseek: false,
  mistral: false,
  custom_openai: false,
};

export default function App() {
  const [analysis, setAnalysis] = useState<FinancialAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumo');
  const [preUploadView, setPreUploadView] = useState<'upload' | 'fallback'>('upload');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showStatements, setShowStatements] = useState(false);

  const [serverKeys, setServerKeys] =
    useState<Record<AIProviderType, boolean>>(INITIAL_SERVER_KEYS);
  const [primaryModel, setPrimaryModel] = useState('gemini-4-hydrogen');

  // API keys remain strictly in React state memory; only non-secret prefs are stored
  const [fallbackSettings, setFallbackSettings] = useState<FallbackSettings>(() =>
    loadNonSecretFallbackSettings()
  );

  useEffect(() => {
    fetch('/api/ai-config/status')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          status: {
            primaryModel?: string;
            serverKeys?: Partial<Record<AIProviderType, boolean>>;
            defaultOpenRouterModel?: string;
          } | null
        ) => {
          if (!status) return;
          if (status.primaryModel) setPrimaryModel(status.primaryModel);
          if (status.serverKeys) {
            setServerKeys((prev) => ({ ...prev, ...status.serverKeys }));
          }
          if (
            status.defaultOpenRouterModel &&
            !localStorage.getItem(FALLBACK_PREFS_KEY)
          ) {
            setFallbackSettings((prev) => ({
              ...prev,
              providers: prev.providers.map((p) =>
                p.id === 'default-openrouter'
                  ? { ...p, model: status.defaultOpenRouterModel || p.model }
                  : p
              ),
            }));
          }
        }
      )
      .catch(() => {
        // ignore status check error
      });
  }, []);

  const handleFallbackSettingsChange = (next: FallbackSettings) => {
    setFallbackSettings(next);
    try {
      const nonSecretPrefs = {
        globalEnabled: next.globalEnabled,
        timeoutSeconds: next.timeoutSeconds,
        simulatePrimaryFailure: next.simulatePrimaryFailure,
        providers: next.providers.map((p) => ({
          id: p.id,
          label: p.label,
          provider: p.provider,
          model: p.model,
          customEndpoint: p.customEndpoint,
          enabled: p.enabled,
        })),
      };
      localStorage.setItem(FALLBACK_PREFS_KEY, JSON.stringify(nonSecretPrefs));
    } catch {
      // ignore storage write issues
    }
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setIsLoading(true);
    setLoadingStage('Lendo e estruturando o documento contábil...');

    try {
      const payload = await parseFinancialFile(file);
      const activeReadyCount = fallbackSettings.globalEnabled
        ? fallbackSettings.providers.filter(
            (p) =>
              p.enabled &&
              (Boolean(p.apiKey.trim()) || Boolean(serverKeys[p.provider]))
          ).length
        : 0;

      setLoadingStage(
        activeReadyCount > 0
          ? `Executando análise fundamentalista (${activeReadyCount} ${
              activeReadyCount === 1 ? 'IA de contingência ativa' : 'IAs de contingência ativas'
            })...`
          : 'Executando análise horizontal/vertical, indicadores e diagnóstico fundamentalista...'
      );

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          fallbackConfig: {
            globalEnabled: fallbackSettings.globalEnabled,
            timeoutSeconds: fallbackSettings.timeoutSeconds,
            simulatePrimaryFailure: fallbackSettings.simulatePrimaryFailure,
            providers: fallbackSettings.providers.map((p) => ({
              id: p.id,
              label: p.label,
              provider: p.provider,
              model: p.model.trim(),
              apiKey: p.apiKey.trim() || undefined,
              customEndpoint: p.customEndpoint?.trim() || undefined,
              enabled: p.enabled,
            })),
          },
        }),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body?.error || 'Falha na comunicação com o motor de análise.'
        );
      }

      setAnalysis(body as FinancialAnalysisResult);
      setActiveTab('resumo');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao processar o arquivo.';
      setError(message);
    } finally {
      setIsLoading(false);
      setLoadingStage('');
    }
  };

  const handleLoadSample = () => {
    setError(null);
    setAnalysis(SAMPLE_COMPANY_ANALYSIS);
    setActiveTab('resumo');
  };

  const handleResetAnalysis = () => {
    setAnalysis(null);
    setError(null);
    setShowStatements(false);
    setActiveTab('resumo');
    setPreUploadView('upload');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar Contract: 3-Zone Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={handleResetAnalysis}
            className="font-display whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] sm:text-lg"
          >
            FinSight Contábil AI
          </button>

          {/* Zone 2: Single-line navigation links */}
          {analysis ? (
            <nav
              aria-label="Navegação da análise"
              className="hidden items-center gap-6 md:flex"
            >
              {ANALYSIS_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative whitespace-nowrap shrink-0 py-5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-[#0F172A]'
                        : 'text-slate-500 hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F172A]" />
                    )}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-6 md:flex"
            >
              <button
                type="button"
                onClick={() => setPreUploadView('upload')}
                className={`relative whitespace-nowrap shrink-0 py-5 text-sm font-medium transition-colors ${
                  preUploadView === 'upload'
                    ? 'text-[#0F172A]'
                    : 'text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                Analisar Arquivo
                {preUploadView === 'upload' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F172A]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setPreUploadView('fallback')}
                className={`relative whitespace-nowrap shrink-0 py-5 text-sm font-medium transition-colors ${
                  preUploadView === 'fallback'
                    ? 'text-[#0F172A]'
                    : 'text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                Fallback IA
                {preUploadView === 'fallback' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F172A]" />
                )}
              </button>
            </nav>
          )}

          {/* Zone 3: Primary Action */}
          <div className="shrink-0">
            {analysis ? (
              <button
                type="button"
                onClick={handleResetAnalysis}
                className="whitespace-nowrap shrink-0 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A]"
              >
                Nova Análise
              </button>
            ) : (
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSample}
                className="whitespace-nowrap shrink-0 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F172A] disabled:opacity-50"
              >
                Balanço de Exemplo
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {!analysis ? (
        <main className="pb-16">
          {/* Mobile tab strip before upload */}
          <div className="border-b border-[#E2E8F0] bg-white md:hidden">
            <div className="mx-auto flex max-w-[1280px] gap-1 px-4 py-2">
              <button
                type="button"
                onClick={() => setPreUploadView('upload')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  preUploadView === 'upload'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Analisar Arquivo
              </button>
              <button
                type="button"
                onClick={() => setPreUploadView('fallback')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  preUploadView === 'fallback'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Fallback IA
              </button>
            </div>
          </div>

          {preUploadView === 'upload' ? (
            <UploadView
              onFileSelected={handleFileSelected}
              onLoadSample={handleLoadSample}
              isLoading={isLoading}
              loadingStage={loadingStage}
              error={error}
            />
          ) : (
            <div className="px-4 pt-8 sm:px-6 lg:pt-10">
              <TabFallbackConfig
                settings={fallbackSettings}
                onChange={handleFallbackSettingsChange}
                serverKeys={serverKeys}
                primaryModel={primaryModel}
              />
            </div>
          )}
        </main>
      ) : (
        <main className="pb-16">
          <AuditBanner
            analysis={analysis}
            onOpenStatements={() => setShowStatements(true)}
          />

          {/* Mobile / Compact Tab Bar */}
          <div className="border-b border-[#E2E8F0] bg-white md:hidden">
            <div className="mx-auto flex max-w-[1280px] gap-1 overflow-x-auto px-4 py-2">
              {ANALYSIS_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6">
            {activeTab === 'resumo' && (
              <TabResumoExecutivo analysis={analysis} />
            )}
            {activeTab === 'indicadores' && (
              <TabIndicadores analysis={analysis} />
            )}
            {activeTab === 'destaques' && (
              <TabDestaquesAtencao analysis={analysis} />
            )}
            {activeTab === 'simulador' && <TabSimulador analysis={analysis} />}
            {activeTab === 'fallback' && (
              <TabFallbackConfig
                settings={fallbackSettings}
                onChange={handleFallbackSettingsChange}
                serverKeys={serverKeys}
                primaryModel={primaryModel}
              />
            )}
          </div>

          {showStatements && (
            <StatementsModal
              analysis={analysis}
              onClose={() => setShowStatements(false)}
            />
          )}
        </main>
      )}
    </div>
  );
}
