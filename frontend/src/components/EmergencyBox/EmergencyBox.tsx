import clsx from 'clsx'
import styles from './EmergencyBox.module.css'

// Telefones de emergência, sempre visíveis.
export default function EmergencyBox({ className }: { className?: string }) {
  return (
    <aside className={clsx(styles.caixa, className)} aria-label="Telefones de emergência">
      <span className={styles.titulo}>Emergência</span>
      <p className={styles.principal}>
        193 <span>Bombeiros</span>
      </p>
      <p className={styles.secundario}>
        192 <span>SAMU</span>
      </p>
    </aside>
  )
}
