import { useEffect, useState } from 'react'

// Chama `aoExpirar` depois de `tempoMs` sem nenhuma interação.
// Conta como interação: toque ou clique na tela, tecla, ou qualquer mudança
// em `atividade` (ex.: um contador de botões apertados na placa).
// Só conta o tempo enquanto `ativo` for true.
export function useInatividade(tempoMs: number, ativo: boolean, aoExpirar: () => void, atividade: unknown) {
  const [toques, setToques] = useState(0)

  useEffect(() => {
    const marcar = () => setToques((t) => t + 1)
    window.addEventListener('pointerdown', marcar)
    window.addEventListener('keydown', marcar)
    return () => {
      window.removeEventListener('pointerdown', marcar)
      window.removeEventListener('keydown', marcar)
    }
  }, [])

  useEffect(() => {
    if (!ativo) return
    const timer = setTimeout(aoExpirar, tempoMs)
    return () => clearTimeout(timer)
  }, [tempoMs, ativo, aoExpirar, atividade, toques])
}
