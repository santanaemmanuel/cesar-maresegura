import clsx from 'clsx'
import ConditionTile from '../ConditionTile/ConditionTile'
import { Waves, WindRose, TideCurve, Weather, UvScale, Moon, type CondicaoTempo } from '../Illustrations/Illustrations'
import { numero, horaEmNumero, nomeDirecao, nivelUv } from '../../services/formatos'
import styles from './ConditionsGrid.module.css'

// Mesmo formato (simplificado) do bloco "geral" do dados_praias.json.
export type Condicoes = {
  agora: string // "12:13"
  ondas: { alturaM: number; periodoS: number }
  vento: { velocidadeKmh: number; rajadaKmh: number; direcaoGraus: number }
  mare: { tendencia: 'subindo' | 'descendo'; proximaAlta: string; proximaBaixa: string }
  tempo: { condicao: CondicaoTempo; temperaturaC: number; sensacaoC: number }
  uv: number
  lua: { fase: string; iluminacaoPct: number; minguante: boolean }
}

const TEXTO_TEMPO: Record<CondicaoTempo, string> = {
  sol: 'Ensolarado',
  parcial: 'Parcialmente nublado',
  nublado: 'Nublado',
  chuva: 'Chuva',
}

export default function ConditionsGrid({ dados, className }: { dados: Condicoes; className?: string }) {
  const { ondas, vento, mare, tempo, uv, lua } = dados
  const descendo = mare.tendencia === 'descendo'

  return (
    <div className={clsx(styles.grade, className)}>
      <ConditionTile
        rotulo="Ondas"
        valor={numero(ondas.alturaM, 1)}
        unidade="m"
        detalhe={`Período de ${numero(ondas.periodoS, 1)} s`}
        desenho={<Waves />}
        posicao="faixa"
      />
      <ConditionTile
        rotulo="Vento"
        valor={numero(vento.velocidadeKmh)}
        unidade="km/h"
        detalhe={`Do ${nomeDirecao(vento.direcaoGraus)} · rajadas de ${numero(vento.rajadaKmh)}\u00a0km/h`}
        desenho={<WindRose direcaoGraus={vento.direcaoGraus} />}
      />
      <ConditionTile
        rotulo={descendo ? 'Maré baixa' : 'Maré alta'}
        valor={descendo ? mare.proximaBaixa : mare.proximaAlta}
        detalhe={descendo ? `Descendo · alta às ${mare.proximaAlta}` : `Subindo · baixa às ${mare.proximaBaixa}`}
        desenho={
          <TideCurve
            agora={horaEmNumero(dados.agora)}
            proximaAlta={horaEmNumero(mare.proximaAlta)}
            proximaBaixa={horaEmNumero(mare.proximaBaixa)}
          />
        }
        posicao="faixa"
      />
      <ConditionTile
        rotulo="Tempo"
        valor={numero(tempo.temperaturaC)}
        unidade="°C"
        detalhe={`${TEXTO_TEMPO[tempo.condicao]} · sensação ${numero(tempo.sensacaoC)} °C`}
        desenho={<Weather condicao={tempo.condicao} />}
      />
      <ConditionTile
        rotulo="Índice UV"
        valor={numero(uv)}
        unidade={nivelUv(uv)}
        detalhe={uv >= 3 ? 'Use protetor e procure sombra' : 'Proteção solar básica'}
        desenho={<UvScale indice={uv} />}
        posicao="regua"
      />
      <ConditionTile
        rotulo="Lua"
        valor={numero(lua.iluminacaoPct)}
        unidade="%"
        detalhe={lua.fase}
        desenho={<Moon iluminacaoPct={lua.iluminacaoPct} minguante={lua.minguante} />}
      />
    </div>
  )
}
