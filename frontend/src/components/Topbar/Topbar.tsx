import { horaCurta, dataPorExtenso } from '../../services/formatos'
import { NOME_REGIAO } from '../../services/trechos'
import logo from '../../assets/logo.png'
import styles from './Topbar.module.css'

// "Boa Viagem e Piedade (Recife e ...)" -> "Boa Viagem e Piedade"
const regiao = NOME_REGIAO.replace(/\s*\(.*\)\s*$/, '')

// Barra do topo: marca, região e relógio.
export default function Topbar({ agora }: { agora: Date }) {
  return (
    <header className={styles.topo}>
      <img className={styles.marca} src={logo} alt="" />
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
