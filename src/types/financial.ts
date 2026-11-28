export type RiskLevel = 'Baixo' | 'Moderado' | 'Elevado' | 'Crítico';
export type IndicatorStatus = 'Saudável' | 'Atenção' | 'Crítico' | 'Indisponível';

export interface BalanceSheetSnapshot {
  ativoTotal: number | null;
  ativoCirculante: number | null;
  disponivel: number | null;
  clientes: number | null;
  estoques: number | null;
  ativoNaoCirculante: number | null;
  imobilizado: number | null;
  passivoTotal: number | null;
  passivoCirculante: number | null;
  passivoNaoCirculante: number | null;
  dividaOnerosaBruta: number | null;
  patrimonioLiquido: number | null;
}

export interface DreSnapshot {
  receitaBruta: number | null;
  deducoesReceita: number | null;
  receitaLiquida: number | null;
  custosCmv: number | null;
  lucroBruto: number | null;
  despesasOperacionais: number | null;
  ebit: number | null;
  resultadoFinanceiro: number | null;
  despesaFinanceira: number | null;
  resultadoAntesIr: number | null;
  lucroLiquido: number | null;
}

export interface AhAvLineItem {
  demonstrativo: 'Balanço' | 'DRE';
  conta: string;
  valorAnterior: number | null;
  valorAtual: number | null;
  variacaoHorizontalPct: number | null;
  analiseVerticalAtualPct: number | null;
  analiseVerticalAnteriorPct: number | null;
}

export interface FundamentalIndicator {
  id: string;
  nome: string;
  categoria: 'Liquidez' | 'Estrutura' | 'Rentabilidade';
  valor: number | null;
  unidade: 'x' | '%' | 'R$';
  valorAnterior: number | null;
  status: IndicatorStatus;
  interpretacao: string;
  formula: string;
  substituicaoNumerica: string;
  referencia: string;
}

export interface RiskItem {
  dimensao: 'Liquidez' | 'Operacional' | 'Patrimonial' | 'Endividamento' | 'Rentabilidade';
  nivel: RiskLevel;
  justificativa: string;
}

export interface PositiveHighlight {
  titulo: string;
  conta: string;
  variacaoHorizontal: string;
  participacaoVertical: string;
  impactoFinanceiro: string;
  descricao: string;
}

export interface AttentionPoint {
  titulo: string;
  conta: string;
  severidade: 'Moderado' | 'Elevado' | 'Crítico';
  variacaoHorizontal: string;
  participacaoVertical: string;
  descricao: string;
  recomendacao: string;
}

export interface FinancialAnalysisResult {
  auditoria: {
    empresa: string;
    setorEstimado: string;
    periodoAtual: string;
    periodoAnterior: string | null;
    moeda: string;
    escalaOriginal: string;
    suficienciaDados: 'Completa' | 'Parcial' | 'Insuficiente';
    confirmacaoLeitura: string;
    alertasDadosAusentes: string[];
    informacoesAdicionaisRecomendadas: string[];
  };
  balancoAtual: BalanceSheetSnapshot;
  balancoAnterior: BalanceSheetSnapshot | null;
  dreAtual: DreSnapshot;
  dreAnterior: DreSnapshot | null;
  analiseHorizontalVertical: AhAvLineItem[];
  resumoExecutivo: {
    paragrafo1SaudeOperacional: string;
    paragrafo2EquilibrioFinanceiro: string;
    paragrafo3VereditoGerencial: string;
  };
  mapaRiscos: RiskItem[];
  conclusaoExecutiva: {
    situacaoAtual: string;
    principalProblema: string;
    principalRisco: string;
    prioridadeCorrecao: string;
  };
  indicadores: {
    liquidez: FundamentalIndicator[];
    estruturaCapital: FundamentalIndicator[];
    rentabilidade: FundamentalIndicator[];
  };
  destaquesPositivos: PositiveHighlight[];
  pontosAtencao: AttentionPoint[];
}

export interface AIExecutionMeta {
  provider: 'gemini' | 'openrouter';
  model: string;
  fallbackUsed: boolean;
  primaryError?: string;
  durationMs: number;
  timestamp: string;
}

export interface AIConfig {
  primaryModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  openRouter: {
    enabled: boolean;
    apiKey: string;
    model: string;
    temperature: number;
    simulatePrimaryFailure: boolean;
  };
}

export interface ExecutionLogEntry {
  id: string;
  timestamp: string;
  fileName: string;
  provider: 'gemini' | 'openrouter';
  model: string;
  fallbackUsed: boolean;
  primaryError?: string;
  durationMs: number;
  status: 'sucesso' | 'erro';
  errorMessage?: string;
}

export interface ServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  openRouterEnvConfigured: boolean;
}
