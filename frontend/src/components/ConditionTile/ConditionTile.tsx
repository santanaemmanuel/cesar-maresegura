import type { ReactNode } from 'react'
import clsx from 'clsx'
import styles from './ConditionTile.module.css'

type ConditionTileProps = {
  rotulo: string
  valor: string
  unidade?: string
  detalhe: ReactNode
  desenho: ReactNode
  // onde fica o desenho na tela deitada:
  // 'lado' (ao lado do número), 'faixa' (faixa larga embaixo) ou 'regua' (régua baixa embaixo)
  posicao?: 'lado' | 'faixa' | 'regua'
}

// Um quadro de condição: rótulo, número grande, desenho e uma linha de detalhe.
export default function ConditionTile({ rotulo, valor, unidade, detalhe, desenho, posicao = 'lado' }: ConditionTileProps) {
  return (
    <div className={clsx(styles.quadro, styles[posicao])}>
      <div className={styles.rotulo}>{rotulo}</div>
      <div className={styles.linha}>
        <div className={styles.valor}>
          {valor}
          {unidade && <span> {unidade}</span>}
        </div>
        <div className={styles.desenho}>{desenho}</div>
      </div>
      <div className={styles.detalhe}>{detalhe}</div>
    </div>
  )
}
