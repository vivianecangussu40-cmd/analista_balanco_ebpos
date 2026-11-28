import type { IndicatorStatus, IndicatorUnit, RiskLevel } from '../types/financial';

export function formatMoney(
  value: number | null | undefined,
  unit = 'R$ mil',
  options?: { compact?: boolean; showUnit?: boolean }
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: abs >= 100 || Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);

  const prefix = unit.startsWith('R$') ? 'R$ ' : '';
  const suffix =
    options?.showUnit && unit !== 'R$' ? ` ${unit.replace(/^R\$\s*/i, '')}` : '';
  if (value < 0) {
    return `-${prefix}${formatted.replace('-', '')}${suffix}`;
  }
  return `${prefix}${formatted}${suffix}`;
}

export function formatPercent(
  value: number | null | undefined,
  decimals = 2,
  includeSign = false
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  const sign = includeSign && value > 0 ? '+' : '';
  return `${sign}${formatted}%`;
}

export function formatMultiple(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
  return `${formatted}x`;
}

export function formatIndicatorValue(
  value: number | null | undefined,
  unidade: IndicatorUnit,
  moedaUnidade = 'R$ mil'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Indisponível';
  }
  if (unidade === 'x') return formatMultiple(value);
  if (unidade === '%') return formatPercent(value, 2);
  return formatMoney(value, moedaUnidade, { showUnit: true });
}

export function getStatusStyles(status: IndicatorStatus): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Saudável':
      return {
        bg: 'bg-emerald-50',
        text: 'text-[#059669]',
        border: 'border-emerald-200',
      };
    case 'Atenção':
      return {
        bg: 'bg-amber-50',
        text: 'text-[#D97706]',
        border: 'border-amber-200',
      };
    case 'Crítico':
      return {
        bg: 'bg-red-50',
        text: 'text-[#DC2626]',
        border: 'border-red-200',
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-600',
        border: 'border-slate-200',
      };
  }
}

export function getRiskStyles(nivel: RiskLevel): {
  bg: string;
  text: string;
  border: string;
} {
  switch (nivel) {
    case 'Baixo':
      return {
        bg: 'bg-emerald-50',
        text: 'text-[#059669]',
        border: 'border-emerald-200',
      };
    case 'Moderado':
      return {
        bg: 'bg-amber-50',
        text: 'text-[#D97706]',
        border: 'border-amber-200',
      };
    case 'Elevado':
      return {
        bg: 'bg-orange-50',
        text: 'text-orange-700',
        border: 'border-orange-200',
      };
    case 'Crítico':
      return {
        bg: 'bg-red-50',
        text: 'text-[#DC2626]',
        border: 'border-red-200',
      };
  }
}
