import { useEffect, useState } from 'react'

// Hora mostrada na tela: a da placa (acertada pela internet) quando ela
// informa; senão, a do aparelho que mostra a tela. Anda sozinha a cada
// segundo, mesmo se a placa parar de responder.
export function useRelogio(agoraPlacaS: number | null): Date {
  const [diferencaMs, setDiferencaMs] = useState(0)
  const [, setTique] = useState(0)

  useEffect(() => {
    if (agoraPlacaS) setDiferencaMs(agoraPlacaS * 1000 - Date.now())
  }, [agoraPlacaS])

  useEffect(() => {
    const timer = setInterval(() => setTique((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  return new Date(Date.now() + diferencaMs)
}
