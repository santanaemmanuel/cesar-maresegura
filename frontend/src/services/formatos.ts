// Funções de texto e número usadas no painel (tudo em português do Brasil).

// 1.24 -> "1,2"
export function numero(valor: number, casas = 0): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

const DIRECOES = [
  'norte', 'norte-nordeste', 'nordeste', 'leste-nordeste',
  'leste', 'leste-sudeste', 'sudeste', 'sul-sudeste',
  'sul', 'sul-sudoeste', 'sudoeste', 'oeste-sudoeste',
  'oeste', 'oeste-noroeste', 'noroeste', 'norte-noroeste',
]

// 118 graus -> "leste-sudeste" (de onde o vento vem)
export function nomeDirecao(graus: number): string {
  return DIRECOES[Math.round((((graus % 360) + 360) % 360) / 22.5) % 16]
}

// Escala da OMS para o índice UV
export function nivelUv(indice: number): string {
  if (indice < 3) return 'baixo'
  if (indice < 6) return 'moderado'
  if (indice < 8) return 'alto'
  if (indice < 11) return 'muito alto'
  return 'extremo'
}

// Date -> "16:02" (horário do aparelho que mostra a tela)
export function horaCurta(momento: Date): string {
  return momento.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// Date -> "quarta, 9 de dezembro"
export function dataPorExtenso(momento: Date): string {
  const semana = momento.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')
  const dia = momento.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
  return `${semana}, ${dia}`
}
