import { useState } from 'react'
import TotemLayout from '../../components/TotemLayout/TotemLayout'
import Topbar from '../../components/Topbar/Topbar'
import RiskCard from '../../components/RiskCard/RiskCard'
import ConditionsGrid from '../../components/ConditionsGrid/ConditionsGrid'
import CoastMap from '../../components/CoastMap/CoastMap'
import EmergencyBox from '../../components/EmergencyBox/EmergencyBox'
import { useStatus } from '../../hooks/useStatus'
import { usePainel } from '../../hooks/usePainel'
import { useRelogio } from '../../hooks/useRelogio'
import { useNavegacaoTrechos } from '../../hooks/useNavegacaoTrechos'
import { useBotoes } from '../../hooks/useBotoes'
import { useInatividade } from '../../hooks/useInatividade'
import { VOLTAR_AO_INICIO_APOS_MS } from '../../config'
import { TRECHOS, INDICE_DO_TOTEM } from '../../services/trechos'
import { montarCondicoes } from '../../services/condicoes'
import { riscoDemonstracao } from '../../mocks/painel'
import styles from './Home.module.css'

// Tela principal do totem. A página só decide ONDE cada parte fica;
// a aparência de cada parte fica dentro do próprio componente.
export default function Home() {
  // Risco do trecho do totem e hora: vêm da placa (/api/status, a cada segundo).
  const { risco, conexao, agora: agoraPlaca } = useStatus()
  const agora = useRelogio(agoraPlaca)
  // Tempo, ondas e maré: a placa busca sozinha e entrega em /api/painel.
  const condicoes = montarCondicoes(usePainel(), agora)
  const nav = useNavegacaoTrechos(TRECHOS.length, INDICE_DO_TOTEM)

  // Conta os botões apertados: cada aperto reinicia o tempo de inatividade.
  const [apertos, setApertos] = useState(0)

  // Botões da placa (ou teclado no PC) controlam o mapa da orla e a tela.
  useBotoes((botao) => {
    setApertos((n) => n + 1)
    if (botao === 'ESQUERDA') nav.anterior()
    else if (botao === 'DIREITA') nav.proximo()
    else if (botao === 'SELECT') nav.abrirFoco()
    else if (botao === 'HOME') nav.voltarInicio()
  })

  // Sem interação por um tempo, volta para o trecho do totem.
  useInatividade(VOLTAR_AO_INICIO_APOS_MS, !nav.noInicio, nav.voltarInicio, apertos)

  // Trecho do totem usa a placa; os outros, o risco de demonstração.
  const riscoDe = (i: number) =>
    i === INDICE_DO_TOTEM ? risco : riscoDemonstracao[TRECHOS[i].nome] ?? null

  const trecho = TRECHOS[nav.selecionado]
  const doTotem = nav.selecionado === INDICE_DO_TOTEM

  return (
    <TotemLayout cabecalho={<Topbar agora={agora} />}>
      <main className={styles.principal}>
        <RiskCard
          risco={riscoDe(nav.selecionado)}
          conexao={doTotem ? conexao : 'online'}
          trecho={trecho}
          doTotem={doTotem}
          demonstracao={!doTotem}
          className={styles.risco}
        />
        <ConditionsGrid dados={condicoes} semConexao={conexao === 'offline'} className={styles.condicoes} />
      </main>
      <footer className={styles.rodape}>
        <CoastMap
          trechos={TRECHOS}
          foco={nav.foco}
          selecionado={nav.selecionado}
          indiceTotem={INDICE_DO_TOTEM}
          riscoDe={riscoDe}
          onEscolher={nav.escolher}
          className={styles.orla}
        />
        <EmergencyBox className={styles.emergencia} />
      </footer>
    </TotemLayout>
  )
}
