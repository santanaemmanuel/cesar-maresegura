// Funções de texto e número usadas no painel (tudo em português do Brasil).

// 1.24 -> "1,2"
export function numero(valor: number, casas = 0): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

// "17:00" -> 17 ; "12:13" -> 12.2166...
export function horaEmNumero(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h + (m || 0) / 60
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
