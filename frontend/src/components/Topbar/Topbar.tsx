import { relogio } from '../../mocks/painel'
import type { Trecho } from '../../services/trechos'
import styles from './Topbar.module.css'

type TopbarProps = {
  trecho: Trecho // trecho que a tela está mostrando
  doTotem: boolean // true = é o trecho onde o totem está
}

export default function Topbar({ trecho, doTotem }: TopbarProps) {
  return (
    <header className={styles.topbar}>
      <div className={styles.brand}>
        <div className={styles.brandMark} aria-hidden="true">⛱️</div>
        <div>
          <h1>Maré Segura</h1>
          <p>Informação que protege · SRT</p>
        </div>
      </div>

      <div className={styles.place}>
        <div className={doTotem ? styles.eyebrow : styles.eyebrowOutro}>
          {doTotem ? 'Monitoramento costeiro' : 'Vendo outro trecho · HOME volta'}
        </div>
        <h2>{trecho.titulo}</h2>
        <p>
          {trecho.praia} · {trecho.municipio}
          {trecho.detalhe && <> &nbsp;|&nbsp; {trecho.detalhe}</>}
        </p>
      </div>

      <div className={styles.topRight}>
        <div className={styles.postBadge}>
          <small>Trecho</small>
          <strong>{String(trecho.indice + 1).padStart(2, '0')}</strong>
        </div>
        <div className={styles.clock}>
          <strong>{relogio.hora}</strong>
          <small>{relogio.data}</small>
        </div>
      </div>
    </header>
  )
}
