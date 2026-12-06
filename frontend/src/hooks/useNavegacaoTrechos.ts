import { useMemo, useReducer } from 'react'

// Dois estados separados:
// - foco: o trecho destacado no carrossel (move com ESQUERDA/DIREITA)
// - selecionado: o trecho que a tela inteira está mostrando (muda com SELECT)
type Estado = { foco: number; selecionado: number }

type Acao =
  | { tipo: 'anterior' | 'proximo' | 'abrirFoco' | 'voltarInicio' }
  | { tipo: 'escolher'; indice: number }

export function useNavegacaoTrechos(total: number, inicio: number) {
  const [estado, despachar] = useReducer(
    (e: Estado, acao: Acao): Estado => {
      switch (acao.tipo) {
        case 'anterior':
          return { ...e, foco: (e.foco - 1 + total) % total }
        case 'proximo':
          return { ...e, foco: (e.foco + 1) % total }
        case 'abrirFoco':
          return { ...e, selecionado: e.foco }
        case 'escolher': // toque direto num trecho: foca e abre
          return { foco: acao.indice, selecionado: acao.indice }
        case 'voltarInicio':
          return { foco: inicio, selecionado: inicio }
      }
    },
    { foco: inicio, selecionado: inicio },
  )

  const acoes = useMemo(
    () => ({
      anterior: () => despachar({ tipo: 'anterior' }),
      proximo: () => despachar({ tipo: 'proximo' }),
      abrirFoco: () => despachar({ tipo: 'abrirFoco' }),
      escolher: (indice: number) => despachar({ tipo: 'escolher', indice }),
      voltarInicio: () => despachar({ tipo: 'voltarInicio' }),
    }),
    [],
  )

  return {
    ...estado,
    noInicio: estado.foco === inicio && estado.selecionado === inicio,
    ...acoes,
  }
}
