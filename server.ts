import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import dns from 'node:dns/promises';
import net from 'node:net';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import { extractText } from 'unpdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SYSTEM_INSTRUCTION = `Você é um Analista Financeiro Sênior Especialista em Demonstrações Contábeis Brasileiras (CPC 00, CPC 26, Lei 6.404/76, metodologia de Análise Fundamentalista de Alexandre Assaf Neto, Análise Horizontal/Vertical, Liquidez, Estrutura de Capital, Rentabilidade e Modelo Fleuriet/DuPont).

CONDUTA ANALÍTICA OBRIGATÓRIA:
1. NUNCA invente ou estime dados ausentes. Diferencie rigorosamente fato numérico extraído de interpretação técnica.
2. Se faltar alguma conta essencial no documento (ex.: Estoques, Disponível, Dívida Onerosa Bruta, Despesa Financeira, ou período anterior), sinalize explicitamente a limitação no campo "alertasDadosAusentes" e retorne null tanto na conta ausente quanto em TODOS os indicadores que dependem dela, sem alucinar valores.
3. Preserve exatamente a unidade monetária do documento (ex.: "R$", "R$ mil", "R$ milhões") em "moedaUnidade" e mantenha todos os valores numéricos extraídos nessa mesma unidade.
4. Para os saldos estruturados da DRE ("saldosDre"), informe os valores de "custosCmv", "despesasOperacionais", "despesaFinanceira" e "irCsll" como magnitudes POSITIVAS (absolutas), e "resultadoFinanceiro" e "lucroLiquido" com seu sinal contábil real (negativo se prejuízo/despesa líquida).
5. Execute todas as 4 tarefas analíticas obrigatórias:
   - Estruturar saldos principais do Balanço e da DRE (atual e anterior, se disponível).
   - Executar Análise Horizontal (variação %) e Vertical (% sobre Ativo Total no Balanço e % sobre Receita Líquida na DRE).
   - Calcular todos os indicadores fundamentalistas nas 3 categorias (Liquidez & Capital de Giro, Estrutura de Capital & Endividamento, Rentabilidade & Retorno), incluindo a fórmula exata e a substituição numérica explícita.
   - Classificar os riscos (Baixo, Moderado, Elevado, Crítico) nas 5 dimensões: Liquidez, Operacional, Patrimonial, Endividamento e Rentabilidade.
6. No Resumo Técnico Executivo, escreva para executivos e não contadores em EXATAMENTE 3 parágrafos objetivos, sem jargão excessivo:
   - Parágrafo 1: Saúde operacional, geração de receita e eficiência de custos/margens.
   - Parágrafo 2: Equilíbrio financeiro, liquidez de curto prazo e peso do endividamento.
   - Parágrafo 3: Veredito gerencial (a empresa gera ou destrói valor?), principal risco e prioridade imediata de ação.
7. Responda estritamente no idioma Português (Brasil) seguindo o JSON schema definido.`;

const periodValueSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    atual: { type: Type.NUMBER, nullable: true, description: 'Valor do período mais recente.' },
    anterior: { type: Type.NUMBER, nullable: true, description: 'Valor do período comparativo anterior, ou null se ausente.' },
  },
  required: ['atual', 'anterior'],
};

const statementLineSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    conta: { type: Type.STRING },
    grupo: {
      type: Type.STRING,
      enum: [
        'Ativo Circulante',
        'Ativo Não Circulante',
        'Passivo Circulante',
        'Passivo Não Circulante',
        'Patrimônio Líquido',
        'DRE',
        'Totais',
      ],
    },
    valorAtual: { type: Type.NUMBER, nullable: true },
    valorAnterior: { type: Type.NUMBER, nullable: true },
    ahPercent: { type: Type.NUMBER, nullable: true, description: 'Variação percentual horizontal entre anterior e atual.' },
    avAtualPercent: { type: Type.NUMBER, nullable: true, description: 'Participação percentual sobre Ativo Total (Balanço) ou Receita Líquida (DRE) no período atual.' },
    avAnteriorPercent: { type: Type.NUMBER, nullable: true, description: 'Participação percentual no período anterior.' },
  },
  required: ['conta', 'grupo', 'valorAtual', 'valorAnterior', 'ahPercent', 'avAtualPercent', 'avAnteriorPercent'],
};

const indicatorSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    nome: { type: Type.STRING },
    valorAtual: { type: Type.NUMBER, nullable: true },
    valorAnterior: { type: Type.NUMBER, nullable: true },
    unidade: { type: Type.STRING, enum: ['x', '%', 'moeda'] },
    status: { type: Type.STRING, enum: ['Saudável', 'Atenção', 'Crítico', 'Indisponível'] },
    interpretacao: { type: Type.STRING, description: 'Interpretação prática em 1 frase curta.' },
    formula: { type: Type.STRING, description: 'Fórmula clássica do indicador.' },
    substituicaoNumerica: { type: Type.STRING, description: 'Substituição exata com os números do balanço ou justificativa caso null.' },
  },
  required: ['id', 'nome', 'valorAtual', 'valorAnterior', 'unidade', 'status', 'interpretacao', 'formula', 'substituicaoNumerica'],
};

const riskItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    nivel: { type: Type.STRING, enum: ['Baixo', 'Moderado', 'Elevado', 'Crítico'] },
    justificativa: { type: Type.STRING, description: 'Justificativa curta e factual baseada nos números extraídos.' },
  },
  required: ['nivel', 'justificativa'],
};

const analysisResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    auditoriaDados: {
      type: Type.OBJECT,
      properties: {
        empresa: { type: Type.STRING },
        cnpj: { type: Type.STRING, nullable: true },
        periodoAtual: { type: Type.STRING },
        periodoAnterior: { type: Type.STRING, nullable: true },
        moedaUnidade: { type: Type.STRING, description: 'Ex: R$ mil, R$, R$ milhões' },
        qualidadeDados: { type: Type.STRING, enum: ['Completa', 'Parcial', 'Limitada'] },
        alertasDadosAusentes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Lista de contas ausentes ou limitações detectadas.',
        },
        observacoesMetodologicas: { type: Type.STRING },
      },
      required: [
        'empresa',
        'cnpj',
        'periodoAtual',
        'periodoAnterior',
        'moedaUnidade',
        'qualidadeDados',
        'alertasDadosAusentes',
        'observacoesMetodologicas',
      ],
    },
    saldosBalanco: {
      type: Type.OBJECT,
      properties: {
        ativoTotal: periodValueSchema,
        ativoCirculante: periodValueSchema,
        disponivel: periodValueSchema,
        clientes: periodValueSchema,
        estoques: periodValueSchema,
        ativoNaoCirculante: periodValueSchema,
        imobilizado: periodValueSchema,
        passivoCirculante: periodValueSchema,
        passivoNaoCirculante: periodValueSchema,
        dividaOnerosaBruta: periodValueSchema,
        patrimonioLiquido: periodValueSchema,
      },
      required: [
        'ativoTotal',
        'ativoCirculante',
        'disponivel',
        'clientes',
        'estoques',
        'ativoNaoCirculante',
        'imobilizado',
        'passivoCirculante',
        'passivoNaoCirculante',
        'dividaOnerosaBruta',
        'patrimonioLiquido',
      ],
    },
    saldosDre: {
      type: Type.OBJECT,
      properties: {
        receitaLiquida: periodValueSchema,
        custosCmv: periodValueSchema,
        lucroBruto: periodValueSchema,
        despesasOperacionais: periodValueSchema,
        ebit: periodValueSchema,
        receitaFinanceira: periodValueSchema,
        despesaFinanceira: periodValueSchema,
        resultadoFinanceiro: periodValueSchema,
        irCsll: periodValueSchema,
        lucroLiquido: periodValueSchema,
      },
      required: [
        'receitaLiquida',
        'custosCmv',
        'lucroBruto',
        'despesasOperacionais',
        'ebit',
        'receitaFinanceira',
        'despesaFinanceira',
        'resultadoFinanceiro',
        'irCsll',
        'lucroLiquido',
      ],
    },
    linhasBalanco: { type: Type.ARRAY, items: statementLineSchema },
    linhasDre: { type: Type.ARRAY, items: statementLineSchema },
    resumoExecutivo: {
      type: Type.OBJECT,
      properties: {
        paragrafo1SaudeOperacional: { type: Type.STRING },
        paragrafo2EquilibrioFinanceiro: { type: Type.STRING },
        paragrafo3VereditoGerencial: { type: Type.STRING },
        classificacaoRiscos: {
          type: Type.OBJECT,
          properties: {
            liquidez: riskItemSchema,
            operacional: riskItemSchema,
            patrimonial: riskItemSchema,
            endividamento: riskItemSchema,
            rentabilidade: riskItemSchema,
          },
          required: ['liquidez', 'operacional', 'patrimonial', 'endividamento', 'rentabilidade'],
        },
        quadroConclusao: {
          type: Type.OBJECT,
          properties: {
            situacaoAtual: { type: Type.STRING },
            principalProblema: { type: Type.STRING },
            principalRisco: { type: Type.STRING },
            prioridadeCorrecao: { type: Type.STRING },
          },
          required: ['situacaoAtual', 'principalProblema', 'principalRisco', 'prioridadeCorrecao'],
        },
      },
      required: [
        'paragrafo1SaudeOperacional',
        'paragrafo2EquilibrioFinanceiro',
        'paragrafo3VereditoGerencial',
        'classificacaoRiscos',
        'quadroConclusao',
      ],
    },
    indicadores: {
      type: Type.OBJECT,
      properties: {
        liquidezCapitalGiro: {
          type: Type.ARRAY,
          items: indicatorSchema,
          description: 'Deve conter: Liquidez Corrente, Liquidez Seca, Liquidez Imediata e Capital de Giro Líquido.',
        },
        estruturaEndividamento: {
          type: Type.ARRAY,
          items: indicatorSchema,
          description: 'Deve conter: Endividamento Geral, Participação de Capital de Terceiros, Imobilização do PL e Composição do Endividamento.',
        },
        rentabilidadeRetorno: {
          type: Type.ARRAY,
          items: indicatorSchema,
          description: 'Deve conter: Margem Bruta, Margem Operacional, Margem Líquida, ROA e ROE.',
        },
      },
      required: ['liquidezCapitalGiro', 'estruturaEndividamento', 'rentabilidadeRetorno'],
    },
    destaquesEAtencoes: {
      type: Type.OBJECT,
      properties: {
        destaquesPositivos: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              titulo: { type: Type.STRING },
              contaOuIndicador: { type: Type.STRING },
              variacaoHV: { type: Type.STRING },
              impactoFinanceiro: { type: Type.STRING },
              analise: { type: Type.STRING },
            },
            required: ['titulo', 'contaOuIndicador', 'variacaoHV', 'impactoFinanceiro', 'analise'],
          },
        },
        pontosAtencao: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              titulo: { type: Type.STRING },
              contaOuIndicador: { type: Type.STRING },
              severidade: { type: Type.STRING, enum: ['Atenção', 'Crítico'] },
              variacaoHV: { type: Type.STRING },
              recomendacaoPratica: { type: Type.STRING },
              analise: { type: Type.STRING },
            },
            required: ['titulo', 'contaOuIndicador', 'severidade', 'variacaoHV', 'recomendacaoPratica', 'analise'],
          },
        },
      },
      required: ['destaquesPositivos', 'pontosAtencao'],
    },
  },
  required: [
    'auditoriaDados',
    'saldosBalanco',
    'saldosDre',
    'linhasBalanco',
    'linhasDre',
    'resumoExecutivo',
    'indicadores',
    'destaquesEAtencoes',
  ],
};

const OPENROUTER_CHAT_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

const OPENROUTER_JSON_CONTRACT = `
RETORNE EXCLUSIVAMENTE UM OBJETO JSON VÁLIDO (sem markdown ou texto fora do JSON) com a seguinte estrutura exata:
{
  "auditoriaDados": {
    "empresa": "string",
    "cnpj": "string | null",
    "periodoAtual": "string",
    "periodoAnterior": "string | null",
    "moedaUnidade": "string (ex: R$ mil, R$)",
    "qualidadeDados": "Completa | Parcial | Limitada",
    "alertasDadosAusentes": ["string"],
    "observacoesMetodologicas": "string"
  },
  "saldosBalanco": {
    "ativoTotal": { "atual": number|null, "anterior": number|null },
    "ativoCirculante": { "atual": number|null, "anterior": number|null },
    "disponivel": { "atual": number|null, "anterior": number|null },
    "clientes": { "atual": number|null, "anterior": number|null },
    "estoques": { "atual": number|null, "anterior": number|null },
    "ativoNaoCirculante": { "atual": number|null, "anterior": number|null },
    "imobilizado": { "atual": number|null, "anterior": number|null },
    "passivoCirculante": { "atual": number|null, "anterior": number|null },
    "passivoNaoCirculante": { "atual": number|null, "anterior": number|null },
    "dividaOnerosaBruta": { "atual": number|null, "anterior": number|null },
    "patrimonioLiquido": { "atual": number|null, "anterior": number|null }
  },
  "saldosDre": {
    "receitaLiquida": { "atual": number|null, "anterior": number|null },
    "custosCmv": { "atual": number|null, "anterior": number|null },
    "lucroBruto": { "atual": number|null, "anterior": number|null },
    "despesasOperacionais": { "atual": number|null, "anterior": number|null },
    "ebit": { "atual": number|null, "anterior": number|null },
    "receitaFinanceira": { "atual": number|null, "anterior": number|null },
    "despesaFinanceira": { "atual": number|null, "anterior": number|null },
    "resultadoFinanceiro": { "atual": number|null, "anterior": number|null },
    "irCsll": { "atual": number|null, "anterior": number|null },
    "lucroLiquido": { "atual": number|null, "anterior": number|null }
  },
  "linhasBalanco": [
    {
      "conta": "string",
      "grupo": "Ativo Circulante | Ativo Não Circulante | Passivo Circulante | Passivo Não Circulante | Patrimônio Líquido | Totais",
      "valorAtual": number|null,
      "valorAnterior": number|null,
      "ahPercent": number|null,
      "avAtualPercent": number|null,
      "avAnteriorPercent": number|null
    }
  ],
  "linhasDre": [
    {
      "conta": "string",
      "grupo": "DRE",
      "valorAtual": number|null,
      "valorAnterior": number|null,
      "ahPercent": number|null,
      "avAtualPercent": number|null,
      "avAnteriorPercent": number|null
    }
  ],
  "resumoExecutivo": {
    "paragrafo1SaudeOperacional": "string",
    "paragrafo2EquilibrioFinanceiro": "string",
    "paragrafo3VereditoGerencial": "string",
    "classificacaoRiscos": {
      "liquidez": { "nivel": "Baixo | Moderado | Elevado | Crítico", "justificativa": "string" },
      "operacional": { "nivel": "Baixo | Moderado | Elevado | Crítico", "justificativa": "string" },
      "patrimonial": { "nivel": "Baixo | Moderado | Elevado | Crítico", "justificativa": "string" },
      "endividamento": { "nivel": "Baixo | Moderado | Elevado | Crítico", "justificativa": "string" },
      "rentabilidade": { "nivel": "Baixo | Moderado | Elevado | Crítico", "justificativa": "string" }
    },
    "quadroConclusao": {
      "situacaoAtual": "string",
      "principalProblema": "string",
      "principalRisco": "string",
      "prioridadeCorrecao": "string"
    }
  },
  "indicadores": {
    "liquidezCapitalGiro": [
      { "id": "lc|ls|li|cgl", "nome": "string", "valorAtual": number|null, "valorAnterior": number|null, "unidade": "x | % | moeda", "status": "Saudável | Atenção | Crítico | Indisponível", "interpretacao": "string", "formula": "string", "substituicaoNumerica": "string" }
    ],
    "estruturaEndividamento": [
      { "id": "eg|pct|ipl|ce", "nome": "string", "valorAtual": number|null, "valorAnterior": number|null, "unidade": "x | % | moeda", "status": "Saudável | Atenção | Crítico | Indisponível", "interpretacao": "string", "formula": "string", "substituicaoNumerica": "string" }
    ],
    "rentabilidadeRetorno": [
      { "id": "mb|mo|ml|roa|roe", "nome": "string", "valorAtual": number|null, "valorAnterior": number|null, "unidade": "x | % | moeda", "status": "Saudável | Atenção | Crítico | Indisponível", "interpretacao": "string", "formula": "string", "substituicaoNumerica": "string" }
    ]
  },
  "destaquesEAtencoes": {
    "destaquesPositivos": [
      { "titulo": "string", "contaOuIndicador": "string", "variacaoHV": "string", "impactoFinanceiro": "string", "analise": "string" }
    ],
    "pontosAtencao": [
      { "titulo": "string", "contaOuIndicador": "string", "severidade": "Atenção | Crítico", "variacaoHV": "string", "recomendacaoPratica": "string", "analise": "string" }
    ]
  }
}`;

type AIProviderType =
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'custom_openai';

interface FallbackProviderEntryPayload {
  id?: string;
  label?: string;
  provider?: AIProviderType;
  model?: string;
  apiKey?: string;
  customEndpoint?: string;
  enabled?: boolean;
}

interface FallbackPayloadConfig {
  globalEnabled?: boolean;
  timeoutSeconds?: number;
  simulatePrimaryFailure?: boolean;
  providers?: FallbackProviderEntryPayload[];
  // legacy single-provider compatibility
  enabled?: boolean;
  apiKey?: string;
  model?: string;
}

interface ProviderDefinition {
  displayName: string;
  endpoint: string;
  envKey: string;
  defaultModel: string;
  supportsNativePdf: boolean;
}

const PROVIDER_REGISTRY: Record<AIProviderType, ProviderDefinition> = {
  openrouter: {
    displayName: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    envKey: 'OPENROUTER_API_KEY',
    defaultModel: 'openai/gpt-4.1',
    supportsNativePdf: true,
  },
  openai: {
    displayName: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    envKey: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4.1',
    supportsNativePdf: true,
  },
  anthropic: {
    displayName: 'Anthropic (Claude)',
    endpoint: 'https://api.anthropic.com/v1/messages',
    envKey: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-sonnet-4-20250514',
    supportsNativePdf: true,
  },
  groq: {
    displayName: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    envKey: 'GROQ_API_KEY',
    defaultModel: 'llama-3.3-70b-versatile',
    supportsNativePdf: false,
  },
  deepseek: {
    displayName: 'DeepSeek',
    endpoint: 'https://api.deepseek.com/chat/completions',
    envKey: 'DEEPSEEK_API_KEY',
    defaultModel: 'deepseek-chat',
    supportsNativePdf: false,
  },
  mistral: {
    displayName: 'Mistral AI',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    envKey: 'MISTRAL_API_KEY',
    defaultModel: 'mistral-large-latest',
    supportsNativePdf: false,
  },
  custom_openai: {
    displayName: 'Endpoint Compatível OpenAI',
    endpoint: '',
    envKey: '',
    defaultModel: '',
    supportsNativePdf: false,
  },
};

function isValidModelSlug(model: string): boolean {
  return /^[a-zA-Z0-9._:/-]{2,140}$/.test(model);
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::' || lower.startsWith('::ffff:')) {
      const mappedV4 = lower.replace('::ffff:', '');
      if (net.isIPv4(mappedV4)) return isPrivateOrReservedIp(mappedV4);
      return true;
    }
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateSafeCustomHttpsEndpoint(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('URL de endpoint personalizado inválida.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('O endpoint personalizado deve usar estritamente o protocolo HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credenciais embutidas na URL não são permitidas.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost') ||
    net.isIP(hostname) !== 0
  ) {
    throw new Error('Endereço de endpoint personalizado não permitido.');
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Não foi possível resolver o domínio do endpoint personalizado.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('O endpoint personalizado resolve para uma faixa de rede privada não permitida.');
    }
  }

  return parsed.toString();
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Tempo limite excedido (${Math.round(timeoutMs / 1000)}s) na camada ${label}.`));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(withoutFences) as Record<string, unknown>;
  } catch {
    const firstBrace = withoutFences.indexOf('{');
    const lastBrace = withoutFences.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(withoutFences.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new Error('A IA secundária retornou uma resposta fora do formato JSON esperado.');
  }
}

function normalizeAnalysisPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const auditoria = (raw.auditoriaDados as Record<string, unknown> | undefined) ?? {};
  const indicadores = (raw.indicadores as Record<string, unknown> | undefined) ?? {};
  const destaques = (raw.destaquesEAtencoes as Record<string, unknown> | undefined) ?? {};

  return {
    ...raw,
    auditoriaDados: {
      empresa: auditoria.empresa || 'Empresa Analisada',
      cnpj: auditoria.cnpj ?? null,
      periodoAtual: auditoria.periodoAtual || 'Atual',
      periodoAnterior: auditoria.periodoAnterior ?? null,
      moedaUnidade: auditoria.moedaUnidade || 'R$ mil',
      qualidadeDados: auditoria.qualidadeDados || 'Parcial',
      alertasDadosAusentes: Array.isArray(auditoria.alertasDadosAusentes)
        ? auditoria.alertasDadosAusentes
        : [],
      observacoesMetodologicas:
        auditoria.observacoesMetodologicas || 'Análise estruturada conforme CPC 00 / CPC 26.',
    },
    linhasBalanco: Array.isArray(raw.linhasBalanco) ? raw.linhasBalanco : [],
    linhasDre: Array.isArray(raw.linhasDre) ? raw.linhasDre : [],
    indicadores: {
      liquidezCapitalGiro: Array.isArray(indicadores.liquidezCapitalGiro)
        ? indicadores.liquidezCapitalGiro
        : [],
      estruturaEndividamento: Array.isArray(indicadores.estruturaEndividamento)
        ? indicadores.estruturaEndividamento
        : [],
      rentabilidadeRetorno: Array.isArray(indicadores.rentabilidadeRetorno)
        ? indicadores.rentabilidadeRetorno
        : [],
    },
    destaquesEAtencoes: {
      destaquesPositivos: Array.isArray(destaques.destaquesPositivos)
        ? destaques.destaquesPositivos
        : [],
      pontosAtencao: Array.isArray(destaques.pontosAtencao)
        ? destaques.pontosAtencao
        : [],
    },
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function analyzeWithPrimaryGemini(
  contents: unknown,
  timeoutMs: number
): Promise<{ data: Record<string, unknown>; modelUsed: string }> {
  const ai = getGeminiClient();
  const promptConfig = {
    systemInstruction: SYSTEM_INSTRUCTION,
    responseMimeType: 'application/json',
    responseSchema: analysisResponseSchema,
    thinkingConfig: {
      thinkingLevel: ThinkingLevel.HIGH,
    },
  };

  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: modelName,
            contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
            config: promptConfig,
          }),
          timeoutMs,
          `primária (${modelName})`
        );
        const text = response.text;
        if (!text) {
          throw new Error('O modelo primário retornou uma resposta vazia.');
        }
        return {
          data: normalizeAnalysisPayload(JSON.parse(text) as Record<string, unknown>),
          modelUsed: modelName,
        };
      } catch (err: unknown) {
        lastError = err;
        const message = err instanceof Error ? err.message : String(err);
        const isTransient =
          message.includes('429') ||
          message.includes('503') ||
          message.includes('RESOURCE_EXHAUSTED') ||
          message.includes('UNAVAILABLE');
        if (isTransient && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }
        if (message.includes('NOT_FOUND') || message.includes('404') || isTransient) {
          break;
        }
        throw err;
      }
    }
  }
  throw lastError;
}

async function extractPdfTextFromBase64(base64Data: string): Promise<string> {
  const bytes = new Uint8Array(Buffer.from(base64Data, 'base64'));
  const result = await extractText(bytes, { mergePages: true });
  const text = (result.text || '').trim();
  if (!text) {
    throw new Error('PDF digitalizado sem camada de texto legível para provedor somente-texto.');
  }
  return text;
}

async function resolveProviderEndpoint(
  provider: AIProviderType,
  customEndpoint?: string
): Promise<string> {
  if (provider === 'custom_openai') {
    if (!customEndpoint?.trim()) {
      throw new Error('Informe a URL HTTPS do endpoint compatível OpenAI.');
    }
    return validateSafeCustomHttpsEndpoint(customEndpoint);
  }
  const def = PROVIDER_REGISTRY[provider];
  if (!def) {
    throw new Error(`Provedor de IA não reconhecido: ${provider}`);
  }
  return def.endpoint;
}

function resolveProviderApiKey(
  provider: AIProviderType,
  userKey?: string
): string {
  const cleanedUserKey = userKey?.trim() || '';
  if (cleanedUserKey) return cleanedUserKey;
  const envKeyName = PROVIDER_REGISTRY[provider]?.envKey;
  if (envKeyName && process.env[envKeyName]?.trim()) {
    return process.env[envKeyName]!.trim();
  }
  return '';
}

async function executeProviderCompletion(params: {
  provider: AIProviderType;
  apiKey: string;
  model: string;
  endpoint: string;
  fileName: string;
  mimeType?: string;
  contentType: 'text' | 'base64';
  data: string;
  instructionPrompt: string;
  cachedPdfText: { value: string | null };
}): Promise<{ data: Record<string, unknown>; modelUsed: string }> {
  const {
    provider,
    apiKey,
    model,
    endpoint,
    fileName,
    mimeType,
    contentType,
    data,
    instructionPrompt,
    cachedPdfText,
  } = params;

  const def = PROVIDER_REGISTRY[provider];
  const appReferer = process.env.APP_URL || 'https://finsight-contabil.local';

  // Anthropic Messages API branch
  if (provider === 'anthropic') {
    const userContent =
      contentType === 'base64'
        ? [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: mimeType || 'application/pdf',
                data,
              },
            },
            {
              type: 'text',
              text: `${instructionPrompt}\n\n${OPENROUTER_JSON_CONTRACT}`,
            },
          ]
        : `${instructionPrompt}\n\n${OPENROUTER_JSON_CONTRACT}\n\n--- CONTEÚDO EXTRAÍDO DO DOCUMENTO ---\n${data}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        temperature: 0.1,
        system: SYSTEM_INSTRUCTION,
        messages: [{ role: 'user', content: userContent }],
      }),
    });

    const rawText = await response.text();
    if (!response.ok) {
      let detail = rawText;
      try {
        const parsed = JSON.parse(rawText) as { error?: { message?: string } };
        if (parsed?.error?.message) detail = parsed.error.message;
      } catch {
        // keep raw
      }
      throw new Error(`${def.displayName} (${response.status}): ${detail}`);
    }

    const anthropicRes = JSON.parse(rawText) as {
      content?: Array<{ type?: string; text?: string }>;
      model?: string;
    };
    const textBlock = anthropicRes.content?.find((c) => c.type === 'text')?.text;
    if (!textBlock) {
      throw new Error(`${def.displayName} retornou resposta vazia.`);
    }

    const parsed = extractJsonObject(textBlock);
    return {
      data: normalizeAnalysisPayload(parsed),
      modelUsed: anthropicRes.model || model,
    };
  }

  // OpenAI-compatible Chat Completions branch (OpenRouter, OpenAI, Groq, DeepSeek, Mistral, Custom)
  let effectiveText = data;
  let useNativePdfPart = false;

  if (contentType === 'base64') {
    if (def.supportsNativePdf) {
      useNativePdfPart = true;
    } else {
      if (cachedPdfText.value === null) {
        cachedPdfText.value = await extractPdfTextFromBase64(data);
      }
      effectiveText = cachedPdfText.value;
    }
  }

  const userContent = useNativePdfPart
    ? [
        {
          type: 'text',
          text: `${instructionPrompt}\n\n${OPENROUTER_JSON_CONTRACT}`,
        },
        {
          type: 'file',
          file: {
            filename: fileName,
            file_data: `data:${mimeType || 'application/pdf'};base64,${data}`,
          },
        },
      ]
    : `${instructionPrompt}\n\n${OPENROUTER_JSON_CONTRACT}\n\n--- CONTEÚDO EXTRAÍDO DO DOCUMENTO ---\n${effectiveText}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };

  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = appReferer;
    headers['X-Title'] = 'FinSight Contabil AI';
  }

  const sendCompletion = async (includeResponseFormat: boolean) => {
    const body: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: userContent },
      ],
      temperature: 0.1,
    };

    if (includeResponseFormat) {
      body.response_format = { type: 'json_object' };
    }

    if (provider === 'openrouter' && useNativePdfPart) {
      body.plugins = [
        {
          id: 'file-parser',
          pdf: { engine: 'pdf-text' },
        },
      ];
    }

    return fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  };

  let response = await sendCompletion(true);
  let responseText = await response.text();

  // Some custom gateways or older models reject response_format: json_object
  if (!response.ok && response.status === 400 && responseText.toLowerCase().includes('response_format')) {
    response = await sendCompletion(false);
    responseText = await response.text();
  }

  if (!response.ok) {
    let detail = responseText;
    try {
      const errJson = JSON.parse(responseText) as { error?: { message?: string }; message?: string };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      } else if (errJson?.message) {
        detail = errJson.message;
      }
    } catch {
      // keep raw detail
    }
    throw new Error(`${def.displayName} (${response.status}): ${detail}`);
  }

  const completion = JSON.parse(responseText) as {
    choices?: Array<{ message?: { content?: string } }>;
    model?: string;
  };
  const content = completion?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`O modelo secundário (${def.displayName}) retornou conteúdo vazio.`);
  }

  const parsed = extractJsonObject(content);
  return {
    data: normalizeAnalysisPayload(parsed),
    modelUsed: completion.model || model,
  };
}

async function testProviderConnection(params: {
  provider: AIProviderType;
  apiKey?: string;
  model?: string;
  customEndpoint?: string;
}): Promise<{ ok: true; model: string; providerName: string; latencyMs: number }> {
  const { provider, apiKey, model, customEndpoint } = params;
  const def = PROVIDER_REGISTRY[provider];
  if (!def) {
    throw new Error('Provedor de IA inválido.');
  }

  const resolvedKey = resolveProviderApiKey(provider, apiKey);
  if (!resolvedKey) {
    throw new Error(
      `Informe uma chave de acesso para ${def.displayName}${def.envKey ? ` ou configure ${def.envKey} no servidor` : ''}.`
    );
  }

  const resolvedModel = model?.trim() || def.defaultModel;
  if (!resolvedModel || !isValidModelSlug(resolvedModel)) {
    throw new Error(`Informe um identificador de modelo válido para ${def.displayName}.`);
  }

  const endpoint = await resolveProviderEndpoint(provider, customEndpoint);
  const started = Date.now();

  if (provider === 'anthropic') {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'x-api-key': resolvedKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: resolvedModel,
        max_tokens: 12,
        temperature: 0,
        messages: [{ role: 'user', content: 'Responda apenas: OK' }],
      }),
    });

    const raw = await response.text();
    if (!response.ok) {
      let msg = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: { message?: string } };
        if (parsed?.error?.message) msg = parsed.error.message;
      } catch {
        // keep raw
      }
      throw new Error(`Falha na validação (${def.displayName}): ${msg}`);
    }

    return {
      ok: true,
      model: resolvedModel,
      providerName: def.displayName,
      latencyMs: Date.now() - started,
    };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${resolvedKey}`,
    'Content-Type': 'application/json',
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = process.env.APP_URL || 'https://finsight-contabil.local';
    headers['X-Title'] = 'FinSight Contabil AI';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: resolvedModel,
      messages: [{ role: 'user', content: 'Responda apenas: OK' }],
      max_tokens: 12,
      temperature: 0,
    }),
  });

  const raw = await response.text();
  if (!response.ok) {
    let msg = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
      if (parsed?.error?.message) msg = parsed.error.message;
      else if (parsed?.message) msg = parsed.message;
    } catch {
      // keep raw
    }
    throw new Error(`Falha na validação (${def.displayName}): ${msg}`);
  }

  return {
    ok: true,
    model: resolvedModel,
    providerName: def.displayName,
    latencyMs: Date.now() - started,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/ai-config/status', (_req: Request, res: Response) => {
    res.json({
      primaryModel: 'gemini-4-hydrogen',
      hasServerOpenRouterKey: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      defaultOpenRouterModel: process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4.1',
      serverKeys: {
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        deepseek: Boolean(process.env.DEEPSEEK_API_KEY?.trim()),
        mistral: Boolean(process.env.MISTRAL_API_KEY?.trim()),
        custom_openai: false,
      },
    });
  });

  app.post('/api/fallback/test', async (req: Request, res: Response) => {
    try {
      const { provider = 'openrouter', apiKey, model, customEndpoint } = (req.body || {}) as {
        provider?: AIProviderType;
        apiKey?: string;
        model?: string;
        customEndpoint?: string;
      };
      const result = await testProviderConnection({
        provider,
        apiKey,
        model,
        customEndpoint,
      });
      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Erro ao conectar com o provedor configurado.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/openrouter/test', async (req: Request, res: Response) => {
    try {
      const { apiKey, model } = (req.body || {}) as {
        apiKey?: string;
        model?: string;
      };
      const result = await testProviderConnection({
        provider: 'openrouter',
        apiKey,
        model,
      });
      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Erro ao conectar com a API da OpenRouter.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const { fileName, mimeType, contentType, data, fallbackConfig } = req.body as {
        fileName?: string;
        mimeType?: string;
        contentType?: 'text' | 'base64';
        data?: string;
        fallbackConfig?: FallbackPayloadConfig;
      };

      if (!fileName || !contentType || !data || typeof data !== 'string') {
        res.status(400).json({ error: 'Payload inválido. Envie o arquivo ou conteúdo estruturado para análise.' });
        return;
      }

      if (data.length > 22_000_000) {
        res.status(413).json({ error: 'O arquivo enviado excede o limite máximo permitido (aprox. 15 MB).' });
        return;
      }

      const instructionPrompt = `Analise integralmente a demonstração financeira anexa (arquivo: "${fileName}").
Extraia os saldos do Balanço Patrimonial, DRE e/ou Balancete para os períodos disponíveis, execute Análise Horizontal e Vertical, calcule todos os indicadores fundamentalistas solicitados (retornando null se alguma conta essencial faltar e registrando o motivo em alertasDadosAusentes), classifique os 5 riscos e elabore o Resumo Técnico Executivo em 3 parágrafos, além dos Destaques Positivos e Pontos de Atenção.`;

      let contents: unknown;
      if (contentType === 'base64') {
        contents = {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'application/pdf',
                data,
              },
            },
            { text: instructionPrompt },
          ],
        };
      } else {
        contents = `${instructionPrompt}\n\n--- CONTEÚDO EXTRAÍDO DO DOCUMENTO ---\n${data}`;
      }

      const timeoutSeconds = Math.min(90, Math.max(10, Number(fallbackConfig?.timeoutSeconds) || 45));
      const timeoutMs = timeoutSeconds * 1000;

      try {
        if (fallbackConfig?.simulatePrimaryFailure) {
          throw new Error('Simulação de falha da IA primária ativada pelo usuário.');
        }

        const primaryResult = await analyzeWithPrimaryGemini(contents, timeoutMs);
        res.json({
          ...primaryResult.data,
          _meta: {
            engineUsed: 'primary',
            provider: 'Gemini',
            model: primaryResult.modelUsed,
            fallbackActivated: false,
          },
        });
        return;
      } catch (primaryErr: unknown) {
        const primaryReason =
          primaryErr instanceof Error ? primaryErr.message : 'Falha na IA primária.';

        const globalEnabled =
          fallbackConfig?.globalEnabled ?? fallbackConfig?.enabled ?? false;

        // Build ordered fallback chain (new multi-provider array or legacy single entry)
        let chain: FallbackProviderEntryPayload[] = [];
        if (Array.isArray(fallbackConfig?.providers)) {
          chain = fallbackConfig.providers.filter((p) => p && p.enabled !== false);
        } else if (fallbackConfig?.enabled) {
          chain = [
            {
              id: 'legacy-openrouter',
              label: 'OpenRouter',
              provider: 'openrouter',
              apiKey: fallbackConfig.apiKey,
              model: fallbackConfig.model,
              enabled: true,
            },
          ];
        }

        if (!globalEnabled || chain.length === 0) {
          throw primaryErr;
        }

        console.warn('IA primária falhou; iniciando cadeia de fallback:', primaryReason);
        const cachedPdfText: { value: string | null } = { value: null };
        const attemptErrors: string[] = [];

        for (let i = 0; i < chain.length; i++) {
          const entry = chain[i];
          const providerType: AIProviderType = entry.provider || 'openrouter';
          const def = PROVIDER_REGISTRY[providerType];
          if (!def) {
            attemptErrors.push(`Slot ${i + 1}: provedor desconhecido.`);
            continue;
          }

          const resolvedKey = resolveProviderApiKey(providerType, entry.apiKey);
          if (!resolvedKey) {
            attemptErrors.push(`${entry.label || def.displayName}: chave de acesso ausente.`);
            continue;
          }

          const resolvedModel = entry.model?.trim() || def.defaultModel;
          if (!resolvedModel || !isValidModelSlug(resolvedModel)) {
            attemptErrors.push(`${entry.label || def.displayName}: modelo inválido.`);
            continue;
          }

          try {
            const endpoint = await resolveProviderEndpoint(providerType, entry.customEndpoint);
            const fallbackResult = await withTimeout(
              executeProviderCompletion({
                provider: providerType,
                apiKey: resolvedKey,
                model: resolvedModel,
                endpoint,
                fileName,
                mimeType,
                contentType,
                data,
                instructionPrompt,
                cachedPdfText,
              }),
              Math.max(timeoutMs, 60_000),
              `fallback ${def.displayName}`
            );

            res.json({
              ...fallbackResult.data,
              _meta: {
                engineUsed: 'fallback',
                provider: def.displayName,
                providerLabel: entry.label || def.displayName,
                model: fallbackResult.modelUsed,
                fallbackActivated: true,
                fallbackAttempt: i + 1,
                primaryFailureReason: primaryReason,
              },
            });
            return;
          } catch (fallbackErr: unknown) {
            const errMsg =
              fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
            attemptErrors.push(`${entry.label || def.displayName}: ${errMsg}`);
          }
        }

        throw new Error(
          `IA primária falhou (${primaryReason}). Todas as IAs de fallback falharam: ${attemptErrors.join(' | ')}`
        );
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Falha inesperada ao processar a análise contábil.';
      console.error('Erro em /api/analyze:', message);

      let status = 500;
      if (message.includes('API_KEY_INVALID') || message.includes('400')) status = 400;
      if (message.includes('PERMISSION_DENIED') || message.includes('403')) status = 403;
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) status = 429;

      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinSight Contábil AI server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});
