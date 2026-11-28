export type RiskLevel = 'Baixo' | 'Moderado' | 'Elevado' | 'Crítico';
export type IndicatorStatus = 'Saudável' | 'Atenção' | 'Crítico' | 'Indisponível';
export type IndicatorUnit = 'x' | '%' | 'moeda';

export interface PeriodValue {
  atual: number | null;
  anterior: number | null;
}

export interface StatementLineItem {
  conta: string;
  grupo:
    | 'Ativo Circulante'
    | 'Ativo Não Circulante'
    | 'Passivo Circulante'
    | 'Passivo Não Circulante'
    | 'Patrimônio Líquido'
    | 'DRE'
    | 'Totais';
  valorAtual: number | null;
  valorAnterior: number | null;
  ahPercent: number | null;
  avAtualPercent: number | null;
  avAnteriorPercent: number | null;
}

export interface AuditoriaDados {
  empresa: string;
  cnpj: string | null;
  periodoAtual: string;
  periodoAnterior: string | null;
  moedaUnidade: string;
  qualidadeDados: 'Completa' | 'Parcial' | 'Limitada';
  alertasDadosAusentes: string[];
  observacoesMetodologicas: string;
}

export interface SaldosBalanco {
  ativoTotal: PeriodValue;
  ativoCirculante: PeriodValue;
  disponivel: PeriodValue;
  clientes: PeriodValue;
  estoques: PeriodValue;
  ativoNaoCirculante: PeriodValue;
  imobilizado: PeriodValue;
  passivoCirculante: PeriodValue;
  passivoNaoCirculante: PeriodValue;
  dividaOnerosaBruta: PeriodValue;
  patrimonioLiquido: PeriodValue;
}

export interface SaldosDre {
  receitaLiquida: PeriodValue;
  custosCmv: PeriodValue;
  lucroBruto: PeriodValue;
  despesasOperacionais: PeriodValue;
  ebit: PeriodValue;
  receitaFinanceira: PeriodValue;
  despesaFinanceira: PeriodValue;
  resultadoFinanceiro: PeriodValue;
  irCsll: PeriodValue;
  lucroLiquido: PeriodValue;
}

export interface RiskItem {
  nivel: RiskLevel;
  justificativa: string;
}

export interface ResumoExecutivo {
  paragrafo1SaudeOperacional: string;
  paragrafo2EquilibrioFinanceiro: string;
  paragrafo3VereditoGerencial: string;
  classificacaoRiscos: {
    liquidez: RiskItem;
    operacional: RiskItem;
    patrimonial: RiskItem;
    endividamento: RiskItem;
    rentabilidade: RiskItem;
  };
  quadroConclusao: {
    situacaoAtual: string;
    principalProblema: string;
    principalRisco: string;
    prioridadeCorrecao: string;
  };
}

export interface FundamentalIndicator {
  id: string;
  nome: string;
  valorAtual: number | null;
  valorAnterior: number | null;
  unidade: IndicatorUnit;
  status: IndicatorStatus;
  interpretacao: string;
  formula: string;
  substituicaoNumerica: string;
}

export interface IndicadoresFundamentalistas {
  liquidezCapitalGiro: FundamentalIndicator[];
  estruturaEndividamento: FundamentalIndicator[];
  rentabilidadeRetorno: FundamentalIndicator[];
}

export interface DestaquePositivo {
  titulo: string;
  contaOuIndicador: string;
  variacaoHV: string;
  impactoFinanceiro: string;
  analise: string;
}

export interface PontoAtencao {
  titulo: string;
  contaOuIndicador: string;
  severidade: 'Atenção' | 'Crítico';
  variacaoHV: string;
  recomendacaoPratica: string;
  analise: string;
}

export type AIProviderType =
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'custom_openai';

export interface AnalysisEngineMeta {
  engineUsed: 'primary' | 'fallback';
  provider: string;
  providerLabel?: string;
  model: string;
  fallbackActivated: boolean;
  fallbackAttempt?: number;
  primaryFailureReason?: string;
}

export interface FinancialAnalysisResult {
  auditoriaDados: AuditoriaDados;
  saldosBalanco: SaldosBalanco;
  saldosDre: SaldosDre;
  linhasBalanco: StatementLineItem[];
  linhasDre: StatementLineItem[];
  resumoExecutivo: ResumoExecutivo;
  indicadores: IndicadoresFundamentalistas;
  destaquesEAtencoes: {
    destaquesPositivos: DestaquePositivo[];
    pontosAtencao: PontoAtencao[];
  };
  _meta?: AnalysisEngineMeta;
}

export interface FallbackProviderEntry {
  id: string;
  label: string;
  provider: AIProviderType;
  model: string;
  apiKey: string;
  customEndpoint?: string;
  enabled: boolean;
}

export interface FallbackSettings {
  globalEnabled: boolean;
  timeoutSeconds: number;
  simulatePrimaryFailure: boolean;
  providers: FallbackProviderEntry[];
}

export type ActiveTab =
  | 'resumo'
  | 'indicadores'
  | 'destaques'
  | 'simulador'
  | 'fallback';
