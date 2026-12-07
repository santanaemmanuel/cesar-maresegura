import clsx from 'clsx'
import type { Trecho } from '../../services/trechos'
import type { NivelRisco } from '../../services/api'
import styles from './CoastMap.module.css'

type CoastMapProps = {
  trechos: Trecho[]
  foco: number // trecho destacado (ESQUERDA/DIREITA)
  selecionado: number // trecho aberto na tela
  indiceTotem: number // trecho onde o totem está
  riscoDe: (indice: number) => NivelRisco | null
  onEscolher: (indice: number) => void // toque direto num trecho
  className?: string
}

// Mapa linear da orla: os trechos de norte a sul, cada um na cor do seu risco.
export default function CoastMap({ trechos, foco, selecionado, indiceTotem, riscoDe, onEscolher, className }: CoastMapProps) {
  const praias = [...new Set(trechos.map((t) => t.praia))].join(' e ')

  return (
    <nav className={clsx(styles.orla, className)} aria-label="Trechos da orla">
      <div className={styles.cabeca}>
        <span>
          <strong>A orla, de norte a sul</strong> · {praias}
        </span>
        <span className={styles.dica}>◀ ▶ escolher · SELECT abrir · HOME voltar</span>
      </div>
      <ol className={styles.lista} style={{ gridTemplateColumns: `repeat(${trechos.length}, minmax(0, 1fr))` }}>
        {trechos.map((t, i) => {
          const nivel = riscoDe(i)
          return (
            <li key={t.nome}>
              <button
                className={clsx(styles.trecho, i === foco && styles.foco, i === selecionado && styles.aberto)}
                aria-current={i === selecionado ? 'true' : undefined}
                aria-label={`Trecho ${i + 1}, ${t.nome}, risco ${nivel ?? 'sem dados'}`}
                onClick={(evento) => {
                  onEscolher(i)
                  // o destaque que vale é o do mapa (foco/aberto), não o foco do navegador
                  evento.currentTarget.blur()
                }}
              >
                <span className={styles.aqui}>{i === indiceTotem ? '▼ aqui' : ''}</span>
                <span className={styles.faixa} data-nivel={nivel ?? 'SEM_DADOS'} />
                <strong className={styles.numero}>{String(i + 1).padStart(2, '0')}</strong>
                <span className={styles.nome}>{t.apelido}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
