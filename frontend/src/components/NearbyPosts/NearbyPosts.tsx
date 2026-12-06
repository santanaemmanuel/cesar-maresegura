import { useEffect, useRef } from 'react'
import clsx from 'clsx'
import { Card, CardHeader } from '../Card/Card'
import type { Trecho } from '../../services/trechos'
import type { NivelRisco } from '../../services/api'
import styles from './NearbyPosts.module.css'

type NearbyPostsProps = {
  trechos: Trecho[]
  foco: number // trecho destacado no carrossel
  selecionado: number // trecho aberto na tela
  indiceTotem: number // trecho onde o totem está
  riscoDe: (indice: number) => NivelRisco | null
  onAnterior: () => void
  onProximo: () => void
  onEscolher: (indice: number) => void // toque direto num trecho
  className?: string
}

export default function NearbyPosts({
  trechos, foco, selecionado, indiceTotem, riscoDe, onAnterior, onProximo, onEscolher, className,
}: NearbyPostsProps) {
  const lista = useRef<HTMLOListElement>(null)

  // Mantém o trecho em foco visível, centralizado na faixa.
  useEffect(() => {
    const caixa = lista.current
    const item = caixa?.children[foco] as HTMLElement | undefined
    if (!caixa || !item) return
    caixa.scrollTo({
      left: item.offsetLeft - (caixa.clientWidth - item.clientWidth) / 2,
      behavior: 'smooth',
    })
  }, [foco])

  return (
    <Card className={clsx(styles.nearbyCard, className)}>
      <CardHeader title="POSTOS DA ORLA" sub="◀ ▶ ESCOLHA · SELECT ABRE · HOME VOLTA" />

      <nav className={styles.nav} aria-label="Trechos da orla">
        <button className={styles.arrow} onClick={onAnterior} aria-label="Trecho anterior">‹</button>
        <ol className={styles.lista} ref={lista}>
          {trechos.map((t, i) => (
            <li key={t.nome}>
              <button
                className={clsx(styles.item, i === foco && styles.foco, i === selecionado && styles.selecionado)}
                aria-current={i === selecionado ? 'true' : undefined}
                onClick={() => onEscolher(i)}
              >
                <span className={styles.risco} data-nivel={riscoDe(i) ?? 'SEM_DADOS'} aria-hidden="true" />
                <small>{t.praia}</small>
                <b>{t.titulo}</b>
                <span>{t.detalhe || (t.arrecifes ? 'Com arrecifes' : 'Mar aberto')}</span>
                {i === indiceTotem && <em className={styles.aqui}>Você está aqui</em>}
              </button>
            </li>
          ))}
        </ol>
        <button className={styles.arrow} onClick={onProximo} aria-label="Próximo trecho">›</button>
      </nav>
    </Card>
  )
}
