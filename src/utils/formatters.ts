export function formatCurrencyBRL(value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const abs = Math.abs(value);
  if (compact && abs >= 1_000_000_000) {
    return `${value < 0 ? '-' : ''}R$ ${(abs / 1_000_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} bi`;
  }
  if (compact && abs >= 1_000_000) {
    return `${value < 0 ? '-' : ''}R$ ${(abs / 1_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} mi`;
  }
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function formatPercent(value: number | null | undefined, showSign = false, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatMultiple(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return 'N/D';
  }
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}x`;
}

export function formatIndicatorValue(
  value: number | null | undefined,
  unidade: 'x' | '%' | 'R$'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'N/D';
  }
  if (unidade === 'R$') return formatCurrencyBRL(value, Math.abs(value) >= 1_000_000);
  if (unidade === '%') return formatPercent(value, false, 1);
  return formatMultiple(value, 2);
}

export function calcHorizontalVariation(
  current: number | null | undefined,
  previous: number | null | undefined
): number | null {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    previous === 0
  ) {
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}
