import clsx from 'clsx'
import type { NivelRisco } from '../../services/api'
import type { Conexao } from '../../hooks/useStatus'
import type { Trecho } from '../../services/trechos'
import { textoHistorico } from '../../services/historico'
import styles from './RiskCard.module.css'

// Cor, nome e mensagem de cada situação.
const visual = {
  BAIXO: { tema: styles.baixo, titulo: 'BAIXO', texto: 'Risco baixo não é risco zero. Observe o mar e respeite a sinalização.' },
  MODERADO: { tema: styles.moderado, titulo: 'MODERADO', texto: 'Entre só depois de observar o mar e a sinalização.' },
  ALTO: { tema: styles.alto, titulo: 'ALTO', texto: 'Evite entrar no mar. Siga os guarda-vidas.' },
  conectando: { tema: styles.semDados, titulo: 'CONECTANDO…', texto: 'Buscando as condições do mar na placa.' },
  offline: { tema: styles.semDados, titulo: 'SEM CONEXÃO', texto: 'Não foi possível obter o risco. Consulte os guarda-vidas antes de entrar.' },
}

type RiskCardProps = {
  risco: NivelRisco | null // null = ainda sem dado confiável da placa
  conexao?: Conexao
  trecho: Trecho
  doTotem: boolean // true = trecho onde o totem está
  incompleto?: boolean // faltou algum dado no cálculo: o risco é no mínimo MODERADO
  teste?: boolean // risco forçado pelo Monitor Serial (modo de teste)
  className?: string
}

// Painel grande com o risco do trecho aberto, na cor do nível.
export default function RiskCard({ risco, conexao = 'online', trecho, doTotem, incompleto = false, teste = false, className }: RiskCardProps) {
  const v = risco ? visual[risco] : visual[conexao === 'conectando' ? 'conectando' : 'offline']
  const historico = textoHistorico(trecho.nome)
  const local = [trecho.detalhe, `Trecho ${String(trecho.indice + 1).padStart(2, '0')}`, doTotem && 'você está aqui']
    .filter(Boolean)
    .join(' · ')

  return (
    <section className={clsx(styles.painel, v.tema, className)} role="status" aria-live="polite">
      {!doTotem && <p className={styles.aviso}>Vendo outro trecho · HOME volta</p>}
      <h2 className={styles.nome}>{trecho.titulo}</h2>
      <p className={styles.local}>{local}</p>
      <p className={styles.tipo}>
        {trecho.arrecifes ? 'Com arrecifes' : 'Mar aberto'} · {trecho.status}
      </p>
      {historico && <p className={styles.historico}>{historico} (CEMIT)</p>}

      <div className={styles.espaco} />

      <p className={styles.rotulo}>Risco de banho agora</p>
      <p className={clsx(styles.nivel, v.titulo.length > 8 && styles.nivelLongo)}>{v.titulo}</p>
      <p className={styles.mensagem}>{v.texto}</p>
      <p className={styles.nota}>
        {teste && 'MODO DE TESTE: risco simulado. '}
        {incompleto && 'Faltam dados do tempo ou da maré: risco calculado com cautela, nunca abaixo de MODERADO. '}
        Nenhum trecho do mar é 100% seguro: siga sempre os guarda-vidas.
      </p>
    </section>
  )
}
