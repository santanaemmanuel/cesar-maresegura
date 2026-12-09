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
import styles from './Home.module.css'

// Tela principal do totem. A página só decide ONDE cada parte fica;
// a aparência de cada parte fica dentro do próprio componente.
export default function Home() {
  // Risco do trecho do totem e hora: vêm da placa (/api/status, a cada segundo).
  const { risco, incompleto, teste, conexao, agora: agoraPlaca } = useStatus()
  const agora = useRelogio(agoraPlaca)
  // Tempo, ondas, maré e o risco de todos os trechos: a placa calcula e entrega em /api/painel.
  const painel = usePainel()
  const condicoes = montarCondicoes(painel, agora)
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

  // O trecho do totem usa o mesmo risco das lâmpadas (/api/status); os outros, o calculado em /api/painel.
  // Sem conexão com a placa não mostramos nenhum risco antigo.
  const riscoDe = (i: number) =>
    i === INDICE_DO_TOTEM ? risco : conexao === 'online' ? painel?.riscos?.[i]?.nivel ?? null : null
  const incompletoDe = (i: number) =>
    i === INDICE_DO_TOTEM ? incompleto : painel?.riscos?.[i]?.completo === false

  const trecho = TRECHOS[nav.selecionado]
  const doTotem = nav.selecionado === INDICE_DO_TOTEM

  return (
    <TotemLayout cabecalho={<Topbar agora={agora} />}>
      <main className={styles.principal}>
        <RiskCard
          risco={riscoDe(nav.selecionado)}
          conexao={conexao === 'online' && riscoDe(nav.selecionado) === null ? 'conectando' : conexao}
          trecho={trecho}
          doTotem={doTotem}
          incompleto={incompletoDe(nav.selecionado)}
          teste={doTotem && teste}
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
