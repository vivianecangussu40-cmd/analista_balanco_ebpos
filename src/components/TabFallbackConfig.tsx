import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AIProviderType,
  FallbackProviderEntry,
  FallbackSettings,
} from '../types/financial';

interface TabFallbackConfigProps {
  settings: FallbackSettings;
  onChange: (next: FallbackSettings) => void;
  serverKeys: Record<AIProviderType, boolean>;
  primaryModel: string;
}

interface ProviderPreset {
  type: AIProviderType;
  label: string;
  defaultModel: string;
  models: Array<{ id: string; name: string }>;
  envVarName: string;
}

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    type: 'openrouter',
    label: 'OpenRouter (Gateway Multi-Modelo)',
    defaultModel: 'openai/gpt-4.1',
    envVarName: 'OPENROUTER_API_KEY',
    models: [
      { id: 'openai/gpt-4.1', name: 'OpenAI GPT-4.1' },
      { id: 'anthropic/claude-sonnet-4', name: 'Anthropic Claude Sonnet 4' },
      { id: 'google/gemini-2.5-pro', name: 'Google Gemini 2.5 Pro' },
      { id: 'deepseek/deepseek-chat-v3-0324', name: 'DeepSeek V3' },
      { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Llama 3.3 70B Instruct' },
      { id: 'openrouter/auto', name: 'OpenRouter Auto Router' },
    ],
  },
  {
    type: 'openai',
    label: 'OpenAI (Direto)',
    defaultModel: 'gpt-4.1',
    envVarName: 'OPENAI_API_KEY',
    models: [
      { id: 'gpt-4.1', name: 'GPT-4.1 (Recomendado)' },
      { id: 'gpt-4.1-mini', name: 'GPT-4.1 Mini (Rápido)' },
      { id: 'gpt-4o', name: 'GPT-4o' },
      { id: 'o4-mini', name: 'o4-mini (Raciocínio)' },
    ],
  },
  {
    type: 'anthropic',
    label: 'Anthropic (Claude Direto)',
    defaultModel: 'claude-sonnet-4-20250514',
    envVarName: 'ANTHROPIC_API_KEY',
    models: [
      { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
      { id: 'claude-3-7-sonnet-latest', name: 'Claude 3.7 Sonnet' },
      { id: 'claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku' },
    ],
  },
  {
    type: 'groq',
    label: 'Groq (Inferência Ultra-Rápida)',
    defaultModel: 'llama-3.3-70b-versatile',
    envVarName: 'GROQ_API_KEY',
    models: [
      { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B Versatile' },
      { id: 'qwen/qwen3-32b', name: 'Qwen 3 32B' },
      { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B' },
    ],
  },
  {
    type: 'deepseek',
    label: 'DeepSeek (Direto)',
    defaultModel: 'deepseek-chat',
    envVarName: 'DEEPSEEK_API_KEY',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek Chat (V3)' },
      { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner (R1)' },
    ],
  },
  {
    type: 'mistral',
    label: 'Mistral AI (Direto)',
    defaultModel: 'mistral-large-latest',
    envVarName: 'MISTRAL_API_KEY',
    models: [
      { id: 'mistral-large-latest', name: 'Mistral Large' },
      { id: 'mistral-medium-latest', name: 'Mistral Medium' },
    ],
  },
  {
    type: 'custom_openai',
    label: 'Endpoint Compatível OpenAI (HTTPS)',
    defaultModel: 'gpt-4o-mini',
    envVarName: '',
    models: [],
  },
];

function getPreset(type: AIProviderType): ProviderPreset {
  return PROVIDER_PRESETS.find((p) => p.type === type) || PROVIDER_PRESETS[0];
}

export const TabFallbackConfig: React.FC<TabFallbackConfigProps> = ({
  settings,
  onChange,
  serverKeys,
  primaryModel,
}) => {
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  const updateProvider = (
    id: string,
    patch: Partial<FallbackProviderEntry>
  ) => {
    onChange({
      ...settings,
      providers: settings.providers.map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    });
  };

  const handleProviderTypeChange = (id: string, nextType: AIProviderType) => {
    const preset = getPreset(nextType);
    updateProvider(id, {
      provider: nextType,
      model: preset.defaultModel,
      label: preset.label.split(' (')[0],
      customEndpoint:
        nextType === 'custom_openai' ? 'https://' : undefined,
    });
  };

  const handleAddProvider = (presetType: AIProviderType = 'openai') => {
    const preset = getPreset(presetType);
    const nextIndex = settings.providers.length + 1;
    const newEntry: FallbackProviderEntry = {
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: `${preset.label.split(' (')[0]} #${nextIndex}`,
      provider: presetType,
      model: preset.defaultModel,
      apiKey: '',
      customEndpoint: presetType === 'custom_openai' ? 'https://' : undefined,
      enabled: true,
    };
    onChange({
      ...settings,
      providers: [...settings.providers, newEntry],
    });
  };

  const handleRemoveProvider = (id: string) => {
    onChange({
      ...settings,
      providers: settings.providers.filter((p) => p.id !== id),
    });
  };

  const handleMoveProvider = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= settings.providers.length) return;
    const copy = [...settings.providers];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange({ ...settings, providers: copy });
  };

  const handleTestProvider = async (entry: FallbackProviderEntry) => {
    setTestingId(entry.id);
    setTestResults((prev) => {
      const next = { ...prev };
      delete next[entry.id];
      return next;
    });
    try {
      const response = await fetch('/api/fallback/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: entry.provider,
          apiKey: entry.apiKey.trim() || undefined,
          model: entry.model.trim(),
          customEndpoint: entry.customEndpoint?.trim() || undefined,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        model?: string;
        providerName?: string;
        latencyMs?: number;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'Falha ao validar conexão com o provedor.');
      }
      setTestResults((prev) => ({
        ...prev,
        [entry.id]: {
          ok: true,
          message: `Conexão validada (${data.providerName} · ${data.model} · ${data.latencyMs} ms).`,
        },
      }));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao testar provedor de fallback.';
      setTestResults((prev) => ({
        ...prev,
        [entry.id]: { ok: false, message: msg },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const readyProviders = settings.providers.filter(
    (p) => p.enabled && (Boolean(p.apiKey.trim()) || Boolean(serverKeys[p.provider]))
  );

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Camada de Contingência Multi-IA
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Configure múltiplos provedores e modelos de fallback (OpenRouter,
            OpenAI, Claude, Groq, DeepSeek, Mistral ou endpoints compatíveis)
            em ordem de prioridade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={settings.globalEnabled}
            onClick={() =>
              onChange({ ...settings, globalEnabled: !settings.globalEnabled })
            }
            className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              settings.globalEnabled
                ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            {settings.globalEnabled ? 'Fallback Ativo' : 'Fallback Desativado'}
          </button>

          <button
            type="button"
            onClick={() => handleAddProvider('openrouter')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar IA
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Ordered Provider Slots */}
        <div className="space-y-4 lg:col-span-7">
          {settings.providers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">
                Nenhuma IA de fallback configurada
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adicione OpenRouter, OpenAI, Anthropic, Groq, DeepSeek ou outro
                provedor compatível para ativar a redundância.
              </p>
              <button
                type="button"
                onClick={() => handleAddProvider('openrouter')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Primeiro Provedor
              </button>
            </div>
          ) : (
            settings.providers.map((entry, idx) => {
              const preset = getPreset(entry.provider);
              const hasServerKey = Boolean(serverKeys[entry.provider]);
              const hasAnyKey = Boolean(entry.apiKey.trim()) || hasServerKey;
              const showKey = Boolean(visibleKeys[entry.id]);
              const result = testResults[entry.id];
              const isTesting = testingId === entry.id;

              return (
                <div
                  key={entry.id}
                  className={`rounded-xl border bg-white p-5 sm:p-6 transition-opacity ${
                    entry.enabled
                      ? 'border-[#E2E8F0]'
                      : 'border-slate-200 opacity-75'
                  }`}
                >
                  {/* Card Top Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="font-mono-tabular text-xs font-semibold text-slate-400">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <input
                        type="text"
                        aria-label="Nome de identificação da IA"
                        value={entry.label}
                        onChange={(e) =>
                          updateProvider(entry.id, { label: e.target.value })
                        }
                        className="font-display w-full max-w-[260px] rounded-md border border-transparent px-1.5 py-0.5 text-sm font-bold text-[#0F172A] hover:border-slate-200 focus:border-slate-300 focus:bg-[#F8FAFC] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveProvider(idx, -1)}
                        aria-label="Subir prioridade"
                        title="Subir prioridade"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === settings.providers.length - 1}
                        onClick={() => handleMoveProvider(idx, 1)}
                        aria-label="Descer prioridade"
                        title="Descer prioridade"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={entry.enabled}
                        onClick={() =>
                          updateProvider(entry.id, { enabled: !entry.enabled })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          entry.enabled
                            ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {entry.enabled ? 'Ativa' : 'Pausada'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveProvider(entry.id)}
                        aria-label="Remover provedor"
                        title="Remover provedor"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Provider & Model Row */}
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        Provedor / Padrão de API
                      </label>
                      <select
                        value={entry.provider}
                        onChange={(e) =>
                          handleProviderTypeChange(
                            entry.id,
                            e.target.value as AIProviderType
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                      >
                        {PROVIDER_PRESETS.map((p) => (
                          <option key={p.type} value={p.type}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        Modelo de IA
                      </label>
                      {preset.models.length > 0 ? (
                        <select
                          value={
                            preset.models.some((m) => m.id === entry.model)
                              ? entry.model
                              : '__custom__'
                          }
                          onChange={(e) => {
                            if (e.target.value !== '__custom__') {
                              updateProvider(entry.id, { model: e.target.value });
                            }
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                        >
                          {preset.models.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.id})
                            </option>
                          ))}
                          <option value="__custom__">
                            Outro modelo personalizado...
                          </option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={entry.model}
                          onChange={(e) =>
                            updateProvider(entry.id, { model: e.target.value })
                          }
                          placeholder="Ex.: meta-llama/Llama-3.3-70B-Instruct-Turbo"
                          className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                        />
                      )}
                    </div>
                  </div>

                  {/* Exact Model Slug Input */}
                  {preset.models.length > 0 && (
                    <div className="mt-3 space-y-1">
                      <label className="block text-[11px] font-medium text-slate-500">
                        ID exato do modelo (editável)
                      </label>
                      <input
                        type="text"
                        value={entry.model}
                        onChange={(e) =>
                          updateProvider(entry.id, { model: e.target.value })
                        }
                        placeholder={preset.defaultModel}
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                      />
                    </div>
                  )}

                  {/* Custom Endpoint URL when custom_openai */}
                  {entry.provider === 'custom_openai' && (
                    <div className="mt-3 space-y-1">
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        URL HTTPS do Endpoint Chat Completions
                      </label>
                      <input
                        type="url"
                        value={entry.customEndpoint || ''}
                        onChange={(e) =>
                          updateProvider(entry.id, {
                            customEndpoint: e.target.value,
                          })
                        }
                        placeholder="https://api.together.xyz/v1/chat/completions"
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                      />
                      <p className="text-[11px] text-slate-500">
                        Compatível com gateways públicos HTTPS (Together, Fireworks,
                        Perplexity, vLLM público).
                      </p>
                    </div>
                  )}

                  {/* API Key Input */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#0F172A]">
                        Chave de Acesso ({preset.label.split(' (')[0]})
                      </label>
                      {hasServerKey && (
                        <span className="text-[11px] font-medium text-[#059669]">
                          {preset.envVarName} ativa no servidor
                        </span>
                      )}
                    </div>

                    <div className="relative flex items-center">
                      <input
                        type={showKey ? 'text' : 'password'}
                        autoComplete="off"
                        spellCheck={false}
                        value={entry.apiKey}
                        onChange={(e) =>
                          updateProvider(entry.id, { apiKey: e.target.value })
                        }
                        placeholder={
                          hasServerKey
                            ? `Opcional (usando ${preset.envVarName} do servidor)`
                            : 'Informe a chave de acesso da API...'
                        }
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-[#F8FAFC] py-2 pl-3 pr-10 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F172A] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleKeys((prev) => ({
                            ...prev,
                            [entry.id]: !prev[entry.id],
                          }))
                        }
                        aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                        className="absolute right-2 rounded p-1 text-slate-500 hover:bg-slate-200/60 hover:text-[#0F172A]"
                      >
                        {showKey ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Test Button & Inline Feedback */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      disabled={isTesting || !hasAnyKey}
                      onClick={() => handleTestProvider(entry)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isTesting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Testando...
                        </>
                      ) : (
                        <>
                          <Zap className="h-3.5 w-3.5" />
                          Testar Conexão
                        </>
                      )}
                    </button>

                    <span className="text-[11px] text-slate-500">
                      Ordem de tentativa: #{idx + 1} na cadeia
                    </span>
                  </div>

                  {result && (
                    <div
                      role="status"
                      className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                        result.ok
                          ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
                          : 'border-red-200 bg-red-50 text-[#DC2626]'
                      }`}
                    >
                      {result.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="font-medium">{result.message}</span>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Quick Add Provider Bar */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs font-semibold text-[#0F172A]">
              Adicionar outro provedor à fila de contingência:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PROVIDER_PRESETS.map((preset) => (
                <button
                  key={preset.type}
                  type="button"
                  onClick={() => handleAddProvider(preset.type)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-slate-300 hover:bg-slate-100"
                >
                  <Plus className="h-3 w-3 text-slate-500" />
                  {preset.label.split(' (')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Global Policy & Failover Pipeline */}
        <div className="space-y-6 lg:col-span-5">
          <div className="space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="border-b border-slate-200 pb-4">
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Política Global de Failover
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Controle de tempo limite, testes e segurança das credenciais
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="primary-timeout"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Tempo limite da IA primária
                </label>
                <span className="font-mono-tabular text-sm font-semibold text-[#0F172A]">
                  {settings.timeoutSeconds}s
                </span>
              </div>
              <input
                id="primary-timeout"
                type="range"
                min={15}
                max={90}
                step={5}
                value={settings.timeoutSeconds}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    timeoutSeconds: Number(e.target.value),
                  })
                }
                className="finsight-slider w-full"
              />
              <div className="flex justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>15s</span>
                <span>45s (padrão)</span>
                <span>90s</span>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 transition-colors hover:border-slate-300">
              <input
                type="checkbox"
                checked={settings.simulatePrimaryFailure}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    simulatePrimaryFailure: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F172A]"
              />
              <div>
                <span className="text-xs font-semibold text-[#0F172A]">
                  Simular falha na IA primária (modo de teste)
                </span>
                <p className="mt-0.5 text-xs text-slate-500">
                  Força a execução direta pela cadeia de fallback configurada ao
                  enviar o próximo balanço.
                </p>
              </div>
            </label>

            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    settings.globalEnabled && readyProviders.length > 0
                      ? 'text-[#059669]'
                      : 'text-[#D97706]'
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    {settings.globalEnabled && readyProviders.length > 0
                      ? `${readyProviders.length} ${
                          readyProviders.length === 1
                            ? 'IA secundária pronta'
                            : 'IAs secundárias prontas'
                        } na fila`
                      : !settings.globalEnabled
                        ? 'Contingência desativada globalmente'
                        : 'Nenhuma IA secundária pronta com chave válida'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Por segurança, chaves digitadas manualmente permanecem apenas
                    na memória desta sessão e são enviadas exclusivamente ao proxy
                    do servidor.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              Ordem Atual de Execução
            </h3>
            <div className="divide-y divide-slate-200 text-xs">
              <div className="pb-3">
                <p className="font-semibold text-[#0F172A]">
                  Primária · Google Gemini
                </p>
                <p className="font-mono-tabular mt-0.5 text-slate-500">
                  {primaryModel} (timeout {settings.timeoutSeconds}s)
                </p>
              </div>
              {settings.providers.map((p, idx) => (
                <div key={p.id} className="py-3 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">
                      Fallback {idx + 1} · {p.label || p.provider}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        p.enabled &&
                        (Boolean(p.apiKey.trim()) || Boolean(serverKeys[p.provider]))
                          ? 'text-[#059669]'
                          : 'text-slate-400'
                      }`}
                    >
                      {!p.enabled
                        ? 'Pausada'
                        : Boolean(p.apiKey.trim()) || Boolean(serverKeys[p.provider])
                          ? 'Pronta'
                          : 'Sem chave'}
                    </span>
                  </div>
                  <p className="font-mono-tabular mt-0.5 text-slate-500">
                    {p.model}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
