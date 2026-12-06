import { useState } from 'react'
import TotemLayout from '../../components/TotemLayout/TotemLayout'
import Topbar from '../../components/Topbar/Topbar'
import RiskCard from '../../components/RiskCard/RiskCard'
import TideCard from '../../components/TideCard/TideCard'
import WeatherCard from '../../components/WeatherCard/WeatherCard'
import SunCard from '../../components/SunCard/SunCard'
import MoonCard from '../../components/MoonCard/MoonCard'
import NearbyPosts from '../../components/NearbyPosts/NearbyPosts'
import { useStatus } from '../../hooks/useStatus'
import { useNavegacaoTrechos } from '../../hooks/useNavegacaoTrechos'
import { useBotoes } from '../../hooks/useBotoes'
import { useInatividade } from '../../hooks/useInatividade'
import { VOLTAR_AO_INICIO_APOS_MS } from '../../config'
import { TRECHOS, INDICE_DO_TOTEM } from '../../services/trechos'
import { riscoDemonstracao } from '../../mocks/painel'
import styles from './Home.module.css'

// Tela principal do totem. A página só decide ONDE cada card fica;
// a aparência de cada card fica dentro do próprio componente.
export default function Home() {
  // Risco do trecho do totem: vem da placa.
  const { risco, conexao } = useStatus()
  const nav = useNavegacaoTrechos(TRECHOS.length, INDICE_DO_TOTEM)

  // Conta os botões apertados: cada aperto reinicia o tempo de inatividade.
  const [apertos, setApertos] = useState(0)

  // Botões da placa (ou teclado no PC) controlam o carrossel e a tela.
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
    <TotemLayout cabecalho={<Topbar trecho={trecho} doTotem={doTotem} />}>
      <main className={styles.grid}>
        <RiskCard
          risco={riscoDe(nav.selecionado)}
          conexao={doTotem ? conexao : 'online'}
          trecho={trecho}
          demonstracao={!doTotem}
          className={styles.risk}
        />
        <TideCard className={styles.tide} />
        <WeatherCard className={styles.weather} />
        <SunCard className={styles.sun} />
        <MoonCard className={styles.moon} />
        <NearbyPosts
          trechos={TRECHOS}
          foco={nav.foco}
          selecionado={nav.selecionado}
          indiceTotem={INDICE_DO_TOTEM}
          riscoDe={riscoDe}
          onAnterior={nav.anterior}
          onProximo={nav.proximo}
          onEscolher={nav.escolher}
          className={styles.nearby}
        />
      </main>
    </TotemLayout>
  )
}
