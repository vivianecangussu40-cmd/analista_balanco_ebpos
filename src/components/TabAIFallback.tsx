import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
  Shield,
  Sliders,
} from 'lucide-react';
import type {
  AIConfig,
  ExecutionLogEntry,
  ServerHealthStatus,
} from '../types/financial';

interface TabAIFallbackProps {
  config: AIConfig;
  onChange: (next: AIConfig) => void;
  health: ServerHealthStatus | null;
  executionLogs: ExecutionLogEntry[];
}

const OPENROUTER_MODEL_PRESETS = [
  { id: 'anthropic/claude-3.5-sonnet', label: 'Anthropic · Claude 3.5 Sonnet' },
  { id: 'openai/gpt-4o', label: 'OpenAI · GPT-4o' },
  { id: 'google/gemini-2.5-flash', label: 'Google · Gemini 2.5 Flash (via OpenRouter)' },
  { id: 'deepseek/deepseek-r1', label: 'DeepSeek · R1 (Raciocínio)' },
  { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Meta · Llama 3.3 70B Instruct' },
];

export const TabAIFallback: React.FC<TabAIFallbackProps> = ({
  config,
  onChange,
  health,
  executionLogs,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
  } | null>(null);

  const updateOpenRouter = (patch: Partial<AIConfig['openRouter']>) => {
    setTestResult(null);
    onChange({
      ...config,
      openRouter: {
        ...config.openRouter,
        ...patch,
      },
    });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/openrouter/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: config.openRouter.apiKey,
          model: config.openRouter.model,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResult({
          ok: false,
          message: data.error || 'Não foi possível validar a conexão com o OpenRouter.',
        });
      } else {
        setTestResult({
          ok: true,
          message: `Conexão validada com ${data.model} — resposta: "${data.reply}"`,
          latencyMs: data.latencyMs,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: 'Falha de rede ao comunicar com o proxy local do servidor.',
      });
    } finally {
      setTesting(false);
    }
  };

  const hasOpenRouterKeyReady =
    config.openRouter.apiKey.trim().length > 0 || Boolean(health?.openRouterEnvConfigured);

  return (
    <div className="space-y-8">
      {/* Header Explanation */}
      <div className="max-w-3xl">
        <h2 className="text-xl font-bold text-[#0F172A]">
          Camada de IA Configurável &amp; Fallback OpenRouter
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Configure o motor primário e ative uma IA secundária compatível com o padrão OpenRouter.
          Caso ocorra erro de cota, timeout ou falha na execução do julgamento primário, o servidor
          redireciona automaticamente a demonstração para o modelo secundário mantendo a experiência
          fluida e sem interrupção.
        </p>
      </div>

      {/* Visual Failover Pipeline Architecture */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h3 className="text-xs font-semibold text-slate-500 mb-4">
          Fluxo de Execução e Resiliência em Camadas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center text-xs">
          <div className="md:col-span-2 p-4 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-[#0F172A]">1. Motor Primário (Gemini)</p>
            <p className="mt-1 font-mono text-[11px] text-slate-600">{config.primaryModel}</p>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {health?.geminiConfigured
                ? 'Credencial ativa no servidor'
                : 'Aguardando GEMINI_API_KEY no servidor'}
            </p>
          </div>

          <div className="hidden md:flex justify-center text-slate-400">
            <ArrowRight className="w-4 h-4" />
          </div>

          <div
            className={`md:col-span-2 p-4 rounded-lg border ${
              config.openRouter.enabled
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <p className="font-semibold text-[#0F172A]">2. Fallback Automático (OpenRouter)</p>
            <p className="mt-1 font-mono text-[11px] text-slate-700 truncate">
              {config.openRouter.enabled ? config.openRouter.model : 'Desativado'}
            </p>
            <p
              className={`mt-1.5 text-[11px] font-medium ${
                config.openRouter.enabled && hasOpenRouterKeyReady
                  ? 'text-[#059669]'
                  : 'text-slate-500'
              }`}
            >
              {config.openRouter.enabled
                ? hasOpenRouterKeyReady
                  ? 'Pronto para assumir em caso de erro'
                  : 'Informe uma chave OpenRouter abaixo'
                : 'Ative para habilitar failover'}
            </p>
          </div>

          <div className="hidden md:flex justify-center text-slate-400">
            <ArrowRight className="w-4 h-4" />
          </div>

          <div className="md:col-span-1 p-4 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-[#0F172A]">3. Contrato JSON</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Mesmo schema contábil CPC/Assaf Neto validado.
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Configuration Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Primary Gemini Configuration */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Motor Primário — Gemini API</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Execução server-side com schema estruturado e leitura multimodal de PDF.
              </p>
            </div>
            <Sliders className="w-4 h-4 text-slate-400" />
          </div>

          <div>
            <label htmlFor="primary-model-select" className="block text-xs font-semibold text-[#0F172A] mb-2">
              Modelo Gemini Primário
            </label>
            <select
              id="primary-model-select"
              value={config.primaryModel}
              onChange={(e) =>
                onChange({
                  ...config,
                  primaryModel: e.target.value as AIConfig['primaryModel'],
                })
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono text-[#0F172A] focus:border-slate-400 focus:outline-none"
            >
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Recomendado · Raciocínio Avançado)</option>
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra-rápido)</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#0F172A] mb-2">
              Profundidade de Raciocínio Contábil (Thinking)
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(['LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onChange({ ...config, thinkingLevel: level })}
                  className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    config.thinkingLevel === level
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {level === 'LOW'
                    ? 'Rápido'
                    : level === 'MEDIUM'
                    ? 'Equilibrado'
                    : 'Profundo'}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-600">
            <Shield className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              A credencial do motor primário Gemini é gerenciada automaticamente no servidor via{' '}
              <code className="font-mono text-[#0F172A]">Settings &gt; Secrets</code>, sem exposição
              ao navegador.
            </p>
          </div>
        </section>

        {/* Right: Secondary OpenRouter Fallback Configuration */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Motor Secundário (Fallback) — Padrão OpenRouter
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Endpoint padronizado: <code className="font-mono">https://openrouter.ai/api/v1/chat/completions</code>
              </p>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <span className="text-xs font-semibold text-[#0F172A]">
                {config.openRouter.enabled ? 'Fallback Ativo' : 'Fallback Desativado'}
              </span>
              <input
                type="checkbox"
                checked={config.openRouter.enabled}
                onChange={(e) => updateOpenRouter({ enabled: e.target.checked })}
                className="w-4 h-4 accent-[#0F172A] rounded cursor-pointer"
              />
            </label>
          </div>

          {/* OpenRouter API Key (Session Memory Only) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="openrouter-key" className="text-xs font-semibold text-[#0F172A]">
                Chave de Acesso OpenRouter (API Key)
              </label>
              {health?.openRouterEnvConfigured && !config.openRouter.apiKey && (
                <span className="text-[11px] font-medium text-[#059669]">
                  Variável OPENROUTER_API_KEY detectada no servidor
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="openrouter-key"
                type={showKey ? 'text' : 'password'}
                value={config.openRouter.apiKey}
                onChange={(e) => updateOpenRouter({ apiKey: e.target.value })}
                placeholder="sk-or-v1-..."
                autoComplete="off"
                className="w-full rounded-lg border border-slate-200 bg-white pl-3.5 pr-10 py-2.5 text-sm font-mono text-[#0F172A] placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0F172A] cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Mantida exclusivamente na memória desta sessão (não gravada em localStorage) e
              encaminhada de forma segura via rota proxy do servidor.
            </p>
          </div>

          {/* Model Selection: Presets + Custom OpenRouter ID */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="openrouter-preset" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Modelos Recomendados
              </label>
              <select
                id="openrouter-preset"
                value={
                  OPENROUTER_MODEL_PRESETS.some((p) => p.id === config.openRouter.model)
                    ? config.openRouter.model
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    updateOpenRouter({ model: e.target.value });
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-[#0F172A] focus:border-slate-400 focus:outline-none"
              >
                {OPENROUTER_MODEL_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">Outro modelo customizado...</option>
              </select>
            </div>

            <div>
              <label htmlFor="openrouter-model-id" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                ID do Modelo OpenRouter
              </label>
              <input
                id="openrouter-model-id"
                type="text"
                value={config.openRouter.model}
                onChange={(e) => updateOpenRouter({ model: e.target.value })}
                placeholder="provider/model-name"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-mono text-[#0F172A] focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Temperature & Classroom Failover Simulation Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="openrouter-temp" className="text-xs font-semibold text-[#0F172A]">
                  Temperatura Analítica
                </label>
                <span className="text-xs font-mono tabular-nums text-[#0F172A]">
                  {config.openRouter.temperature.toFixed(2)}
                </span>
              </div>
              <input
                id="openrouter-temp"
                type="range"
                min={0}
                max={0.5}
                step={0.05}
                value={config.openRouter.temperature}
                onChange={(e) => updateOpenRouter({ temperature: Number(e.target.value) })}
                className="w-full finsight-slider"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Recomendado 0,05–0,15 para rigor numérico.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <input
                id="simulate-failover"
                type="checkbox"
                checked={config.openRouter.simulatePrimaryFailure}
                onChange={(e) =>
                  updateOpenRouter({
                    simulatePrimaryFailure: e.target.checked,
                    ...(e.target.checked ? { enabled: true } : {}),
                  })
                }
                className="mt-0.5 w-4 h-4 accent-[#0F172A] rounded cursor-pointer shrink-0"
              />
              <label htmlFor="simulate-failover" className="text-xs cursor-pointer">
                <span className="font-semibold text-[#0F172A] block">
                  Simular falha do motor primário
                </span>
                <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                  Útil para validar em sala de aula o failover fluido para o OpenRouter.
                </span>
              </label>
            </div>
          </div>

          {/* Live Connection Verification */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing || !hasOpenRouterKeyReady}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {testing ? 'Testando OpenRouter...' : 'Testar Conexão OpenRouter'}
            </button>

            {config.openRouter.apiKey && (
              <button
                type="button"
                onClick={() => updateOpenRouter({ apiKey: '' })}
                className="text-xs text-slate-500 hover:text-[#DC2626] transition-colors cursor-pointer"
              >
                Limpar chave da sessão
              </button>
            )}
          </div>

          {testResult && (
            <div
              className={`rounded-lg border p-3.5 flex items-start gap-2.5 text-xs ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-medium">{testResult.message}</p>
                {testResult.latencyMs !== undefined && (
                  <p className="mt-0.5 font-mono text-[11px] opacity-80">
                    Latência: {testResult.latencyMs} ms
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Real Session Execution Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#0F172A]">
            Histórico de Execuções da Sessão
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Registro em memória das chamadas realizadas nesta sessão (apagado ao recarregar, em
            conformidade com confidencialidade contábil).
          </p>
        </div>

        {executionLogs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            Nenhuma análise executada ainda nesta sessão. Importe um balanço ou carregue o exemplo
            para visualizar o roteamento entre motor primário e fallback.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-6">Horário</th>
                  <th className="py-2.5 px-4">Demonstrativo</th>
                  <th className="py-2.5 px-4">Provedor / Modelo</th>
                  <th className="py-2.5 px-4">Roteamento</th>
                  <th className="py-2.5 px-4 text-right font-mono">Tempo</th>
                  <th className="py-2.5 px-6 text-right">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {executionLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-6 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR')}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F172A] max-w-[200px] truncate">
                      {log.fileName}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {log.provider === 'gemini' ? 'Gemini' : 'OpenRouter'} · {log.model}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {log.fallbackUsed ? 'Failover automático ativado' : 'Execução direta'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {(log.durationMs / 1000).toFixed(1)}s
                    </td>
                    <td className="py-3 px-6 text-right font-semibold">
                      <span
                        className={
                          log.status === 'sucesso' ? 'text-[#059669]' : 'text-[#DC2626]'
                        }
                      >
                        {log.status === 'sucesso' ? 'Concluído' : 'Falhou'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
