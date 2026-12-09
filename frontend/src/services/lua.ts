// Fase da lua pelo ciclo sinódico (mesma conta do coleta_dados_praias.py).

const LUA_NOVA_REFERENCIA = Date.UTC(2000, 0, 6, 18, 14) // 06/01/2000 18:14 UTC
const CICLO_DIAS = 29.530588853

const NOMES = [
  'Lua nova', 'Lua crescente', 'Quarto crescente', 'Crescente gibosa',
  'Lua cheia', 'Minguante gibosa', 'Quarto minguante', 'Lua minguante',
]

export type FaseLua = {
  fase: string
  iluminacaoPct: number
  minguante: boolean
}

export function faseDaLua(momento: Date): FaseLua {
  const dias = (momento.getTime() - LUA_NOVA_REFERENCIA) / 86_400_000
  const idade = ((dias % CICLO_DIAS) + CICLO_DIAS) % CICLO_DIAS
  return {
    fase: NOMES[Math.floor((idade / CICLO_DIAS) * 8 + 0.5) % 8],
    iluminacaoPct: ((1 - Math.cos((2 * Math.PI * idade) / CICLO_DIAS)) / 2) * 100,
    minguante: idade > CICLO_DIAS / 2,
  }
}
