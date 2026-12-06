import type { NivelRisco } from '../services/api'

// Dados de demonstração do painel.
// Cada bloco aqui vai ser trocado por dados reais (API da placa ou serviços externos).

export const local = {
  praia: 'Praia de Boa Viagem',
  cidade: 'Recife · Pernambuco · Brasil',
  quiosque: 'Quiosque 12',
  posto: '07',
}

export const relogio = {
  hora: '11:27:00',
  data: 'Domingo, 15 de novembro',
}

export const mare = {
  altura: '1,8',
  direcao: 'Subindo',
  eventos: [
    { titulo: 'Próxima maré alta', hora: '08:42', detalhe: '2,1 m · exemplo' },
    { titulo: 'Maré baixa', hora: '14:51', detalhe: '0,4 m · exemplo' },
    { titulo: 'Maré alta', hora: '21:05', detalhe: '2,0 m · exemplo' },
  ],
}

export const clima = {
  temperatura: 29,
  descricao: 'Parcialmente nublado',
  icone: '🌤️',
  stats: [
    { titulo: 'Vento', valor: '18 km/h', detalhe: 'Direção a integrar' },
    { titulo: 'Umidade', valor: '74%', detalhe: 'Valor ilustrativo' },
    { titulo: 'Chance de chuva', valor: '20%', detalhe: 'Valor ilustrativo' },
    { titulo: 'Sensação térmica', valor: '31 °C', detalhe: 'Valor ilustrativo' },
  ],
}

export const sol = {
  uv: '9 · MUITO ALTO',
  uvPosicao: 86, // posição do marcador na barra, em %
  nascer: '05:00',
  por: '17:20',
}

export const lua = {
  fase: 'Lua crescente',
  iluminacao: 78,
}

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
