import { horaCurta, dataPorExtenso } from '../../services/formatos'
import { NOME_REGIAO } from '../../services/trechos'
import styles from './Topbar.module.css'

// "Boa Viagem e Piedade (Recife e ...)" -> "Boa Viagem e Piedade"
const regiao = NOME_REGIAO.replace(/\s*\(.*\)\s*$/, '')

// Barra do topo: marca, região e relógio.
export default function Topbar({ agora }: { agora: Date }) {
  return (
    <header className={styles.topo}>
      <svg className={styles.marca} viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="#fff" />
        <path d="M6 23c3.5 0 3.5-4 7-4s3.5 4 7 4 3.5-4 7-4 3.5 4 7 4" fill="none" stroke="var(--azul)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className={styles.titulo}>
        <h1>Maré Segura</h1>
        <p>Monitoramento costeiro · {regiao}</p>
      </div>
      <div className={styles.relogio}>
        <strong>{horaCurta(agora)}</strong>
        <span>{dataPorExtenso(agora)}</span>
      </div>
    </header>
  )
}
