import { useEffect, useState } from 'react'
import { buscarPainel, type Painel } from '../services/api'

const INTERVALO_MS = 60_000 // a placa só busca dados novos a cada 15 min
const INTERVALO_SEM_DADOS_MS = 5_000 // logo depois de ligar, pergunta mais vezes

// Lê /api/painel (tempo, ondas e maré) da placa.
// Se uma leitura falhar, continua mostrando a última que deu certo.
export function usePainel(): Painel | null {
  const [painel, setPainel] = useState<Painel | null>(null)

  useEffect(() => {
    let ativo = true
    let timer: ReturnType<typeof setTimeout>
    let completo = false

    async function ler() {
      try {
        const novo = await buscarPainel()
        if (!ativo) return
        setPainel(novo)
        completo = Boolean(novo.clima && novo.ondas && novo.mare)
      } catch {
        // placa fora do ar: a tela de risco já avisa "sem conexão"
      }
      if (ativo) timer = setTimeout(ler, completo ? INTERVALO_MS : INTERVALO_SEM_DADOS_MS)
    }

    ler()
    return () => {
      ativo = false
      clearTimeout(timer)
    }
  }, [])

  return painel
}
