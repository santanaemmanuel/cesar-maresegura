import { useEffect, useRef } from 'react'

export type Botao = 'ESQUERDA' | 'DIREITA' | 'SELECT' | 'HOME'

const BOTOES: readonly string[] = ['ESQUERDA', 'DIREITA', 'SELECT', 'HOME']

// No PC, o teclado faz o papel dos botões da placa.
const TECLAS: Record<string, Botao> = {
  ArrowLeft: 'ESQUERDA',
  ArrowRight: 'DIREITA',
  Enter: 'SELECT',
  Home: 'HOME',
  Escape: 'HOME',
}

// Em produção a tela vem da própria placa: os eventos ficam na porta 81 dela.
// No `npm run dev`, o Vite repassa /eventos para a placa (veja vite.config.ts).
function enderecoEventos() {
  return import.meta.env.DEV ? '/eventos' : `http://${location.hostname}:81/eventos`
}

// Chama `aoApertar` a cada botão apertado na placa (Server-Sent Events)
// ou tecla equivalente no teclado. Se a conexão cair, o navegador
// reconecta sozinho.
export function useBotoes(aoApertar: (botao: Botao) => void) {
  const callback = useRef(aoApertar)
  useEffect(() => {
    callback.current = aoApertar
  })

  useEffect(() => {
    const fonte = new EventSource(enderecoEventos())
    fonte.onmessage = (evento) => {
      if (BOTOES.includes(evento.data)) callback.current(evento.data as Botao)
    }
    return () => fonte.close()
  }, [])

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      const botao = TECLAS[evento.key]
      if (!botao) return
      evento.preventDefault() // evita o Enter "clicar" de novo no botão em foco
      callback.current(botao)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])
}
