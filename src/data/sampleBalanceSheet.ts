import * as XLSX from 'xlsx';

export const SAMPLE_COMPANY_FILENAME = 'Balanco_DRE_ValeDoSul_2024_2025.xlsx';

export const SAMPLE_FINANCIAL_STATEMENT_TEXT = `# DEMONSTRAÇÕES FINANCEIRAS COMPARATIVAS (CPC 26)
**Empresa:** Metalúrgica e Distribuidora Vale do Sul S.A.
**Setor:** Indústria e Comércio Atacadista de Componentes Metálicos
**Períodos:** Exercícios findos em 31/12/2024 e 31/12/2025
**Moeda:** Valores expressos em Reais (R$)

---

## 1. BALANÇO PATRIMONIAL (Em R$)

| Conta Contábil | 31/12/2024 (R$) | 31/12/2025 (R$) |
|---|---:|---:|
| **ATIVO TOTAL** | **38.400.000** | **46.200.000** |
| **Ativo Circulante (AC)** | **17.600.000** | **21.850.000** |
| Caixa e Equivalentes de Caixa (Disponível) | 3.150.000 | 2.650.000 |
| Contas a Receber de Clientes | 7.850.000 | 10.400.000 |
| Estoques | 5.900.000 | 8.100.000 |
| Tributos a Recuperar e Outros Créditos | 700.000 | 700.000 |
| **Ativo Não Circulante (ANC)** | **20.800.000** | **24.350.000** |
| Realizável a Longo Prazo | 1.600.000 | 1.850.000 |
| Imobilizado Líquido (Máquinas, Galpões e Frota) | 18.200.000 | 21.400.000 |
| Intangível | 1.000.000 | 1.100.000 |
| **PASSIVO E PATRIMÔNIO LÍQUIDO** | **38.400.000** | **46.200.000** |
| **Passivo Circulante (PC)** | **12.400.000** | **18.100.000** |
| Fornecedores | 5.600.000 | 6.800.000 |
| Empréstimos e Financiamentos (Curto Prazo) | 4.200.000 | 8.400.000 |
| Obrigações Trabalhistas e Tributárias | 2.100.000 | 2.350.000 |
| Outras Obrigações de Curto Prazo | 500.000 | 550.000 |
| **Passivo Não Circulante (PNC)** | **10.600.000** | **11.100.000** |
| Empréstimos e Financiamentos (Longo Prazo) | 9.400.000 | 9.800.000 |
| Provisões Fiscais e Contingências | 1.200.000 | 1.300.000 |
| **Patrimônio Líquido (PL)** | **15.400.000** | **17.000.000** |
| Capital Social Integralizado | 10.000.000 | 10.000.000 |
| Reservas de Lucros e Lucros Acumulados | 5.400.000 | 7.000.000 |

*Nota Explicativa 12 — Dívida Onerosa Bruta Total:* Em 31/12/2024: R$ 13.600.000 (CP R$ 4.200.000 + LP R$ 9.400.000). Em 31/12/2025: R$ 18.200.000 (CP R$ 8.400.000 + LP R$ 9.800.000), indexada em 85% ao CDI + 2,8% a.a.

---

## 2. DEMONSTRAÇÃO DO RESULTADO DO EXERCÍCIO — DRE (Em R$)

| Linha da DRE | Exercício 2024 (R$) | Exercício 2025 (R$) |
|---|---:|---:|
| Receita Operacional Bruta | 50.120.000 | 57.850.000 |
| (-) Deduções, Devoluções e Impostos sobre Vendas | (8.020.000) | (9.250.000) |
| **(=) Receita Operacional Líquida** | **42.100.000** | **48.600.000** |
| (-) Custo dos Produtos Vendidos (CPV / CMV) | (27.365.000) | (30.618.000) |
| **(=) Lucro Bruto** | **14.735.000** | **17.982.000** |
| (-) Despesas Comerciais e de Vendas | (4.850.000) | (5.680.000) |
| (-) Despesas Gerais e Administrativas | (4.420.000) | (5.120.000) |
| (-) Depreciação e Amortização Operacional (incluída acima: R$ 1.850.000 em 2025) | — | — |
| **(=) Resultado Operacional (EBIT)** | **5.465.000** | **7.182.000** |
| (+) Receitas Financeiras | 390.000 | 340.000 |
| (-) Despesas Financeiras (Juros sobre Empréstimos) | (2.110.000) | (3.420.000) |
| **(=) Resultado Financeiro Líquido** | **(1.720.000)** | **(3.080.000)** |
| **(=) Resultado Antes do IR e CSLL (LAIR)** | **3.745.000** | **4.102.000** |
| (-) Provisão para IRPJ e CSLL | (1.145.000) | (1.282.000) |
| **(=) Lucro Líquido do Exercício** | **2.600.000** | **2.820.000** |
`;

export function downloadSampleExcelFile(): void {
  const wb = XLSX.utils.book_new();

  const balancoData = [
    ['Metalúrgica e Distribuidora Vale do Sul S.A. — Balanço Patrimonial (Em R$)', '', ''],
    ['Conta Contábil', '31/12/2024', '31/12/2025'],
    ['ATIVO TOTAL', 38400000, 46200000],
    ['Ativo Circulante', 17600000, 21850000],
    ['Caixa e Equivalentes de Caixa (Disponível)', 3150000, 2650000],
    ['Contas a Receber de Clientes', 7850000, 10400000],
    ['Estoques', 5900000, 8100000],
    ['Tributos a Recuperar e Outros Créditos', 700000, 700000],
    ['Ativo Não Circulante', 20800000, 24350000],
    ['Realizável a Longo Prazo', 1600000, 1850000],
    ['Imobilizado Líquido', 18200000, 21400000],
    ['Intangível', 1000000, 1100000],
    ['PASSIVO E PATRIMÔNIO LÍQUIDO', 38400000, 46200000],
    ['Passivo Circulante', 12400000, 18100000],
    ['Fornecedores', 5600000, 6800000],
    ['Empréstimos e Financiamentos (Curto Prazo)', 4200000, 8400000],
    ['Obrigações Trabalhistas e Tributárias', 2100000, 2350000],
    ['Outras Obrigações de Curto Prazo', 500000, 550000],
    ['Passivo Não Circulante', 10600000, 11100000],
    ['Empréstimos e Financiamentos (Longo Prazo)', 9400000, 9800000],
    ['Provisões Fiscais e Contingências', 1200000, 1300000],
    ['Patrimônio Líquido', 15400000, 17000000],
    ['Capital Social Integralizado', 10000000, 10000000],
    ['Reservas de Lucros e Lucros Acumulados', 5400000, 7000000],
  ];

  const dreData = [
    ['Metalúrgica e Distribuidora Vale do Sul S.A. — DRE (Em R$)', '', ''],
    ['Descrição', '2024', '2025'],
    ['Receita Operacional Bruta', 50120000, 57850000],
    ['(-) Deduções e Impostos sobre Vendas', -8020000, -9250000],
    ['(=) Receita Operacional Líquida', 42100000, 48600000],
    ['(-) Custo dos Produtos Vendidos (CPV)', -27365000, -30618000],
    ['(=) Lucro Bruto', 14735000, 17982000],
    ['(-) Despesas Comerciais e de Vendas', -4850000, -5680000],
    ['(-) Despesas Gerais e Administrativas', -4420000, -5120000],
    ['(=) Resultado Operacional (EBIT)', 5465000, 7182000],
    ['(+) Receitas Financeiras', 390000, 340000],
    ['(-) Despesas Financeiras', -2110000, -3420000],
    ['(=) Resultado Financeiro Líquido', -1720000, -3080000],
    ['(=) Resultado Antes do IR e CSLL', 3745000, 4102000],
    ['(-) IRPJ e CSLL', -1145000, -1282000],
    ['(=) Lucro Líquido do Exercício', 2600000, 2820000],
  ];

  const wsBalanco = XLSX.utils.aoa_to_sheet(balancoData);
  const wsDre = XLSX.utils.aoa_to_sheet(dreData);
  XLSX.utils.book_append_sheet(wb, wsBalanco, 'Balanço Patrimonial');
  XLSX.utils.book_append_sheet(wb, wsDre, 'DRE');
  XLSX.writeFile(wb, SAMPLE_COMPANY_FILENAME);
}
