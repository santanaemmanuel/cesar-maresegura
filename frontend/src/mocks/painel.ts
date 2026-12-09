import type { NivelRisco } from '../services/api'

// Dados de demonstração do painel: só o que ainda não vem da placa.

// Risco de demonstração dos outros trechos, até a API de risco existir.
// O trecho do totem NÃO usa este valor: o risco dele vem da placa (/api/status).
// Valores da proposta de fórmula aplicada aos dados reais de 06/12/2026.
export const riscoDemonstracao: Record<string, NivelRisco> = {
  'Primeiro e Segundo Jardim de Boa Viagem (Trecho Norte)': 'MODERADO',
  'Postos 6 a 8 (Padaria Boa Viagem)': 'BAIXO',
  'Quiosques 25 a 31 (Trecho Central)': 'BAIXO',
  'Pracinha de Boa Viagem (Quiosques 36-37)': 'BAIXO',
  'Postos 14 e 15 (Trecho Sul)': 'BAIXO',
  'Hotel Barramares (Divisa Recife/Jaboatão)': 'ALTO',
  'Igrejinha de Piedade': 'ALTO',
  'Sul da Igrejinha (sentido Candeias)': 'MODERADO',
}
