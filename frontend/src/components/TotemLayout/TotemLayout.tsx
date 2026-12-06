import type { ReactNode } from 'react'
import styles from './TotemLayout.module.css'

type TotemLayoutProps = {
  cabecalho: ReactNode // barra do topo (cada página decide o que mostrar nela)
  children: ReactNode
}

// Moldura comum a todas as páginas do totem: fundo + cabeçalho + conteúdo.
export default function TotemLayout({ cabecalho, children }: TotemLayoutProps) {
  return (
    <div className={styles.app}>
      {cabecalho}
      {children}
    </div>
  )
}
