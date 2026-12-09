import clsx from 'clsx'
import ConditionTile from '../ConditionTile/ConditionTile'
import { Waves, WindRose, TideCurve, Weather, UvScale, Moon } from '../Illustrations/Illustrations'
import { numero, nomeDirecao, nivelUv } from '../../services/formatos'
import type { Condicoes } from '../../services/condicoes'
import styles from './ConditionsGrid.module.css'

const SEM_VALOR = '—'
const SEM_DADOS = 'Sem dados agora'

// Créditos exigidos pelas fontes (licença do Open-Meteo: CC BY 4.0)
const CREDITO_OPEN_METEO = 'Tempo e ondas: Open-Meteo.com (CC BY 4.0)'
const CREDITO_MARINHA = 'Maré: Marinha do Brasil (DHN)'

export default function ConditionsGrid({ dados, className }: { dados: Condicoes; className?: string }) {
  const { ondas, vento, mare, tempo, uv, lua } = dados
  const descendo = mare?.tendencia === 'descendo'
  const proxima = descendo ? mare?.baixa : mare?.alta
  const seguinte = descendo ? mare?.alta : mare?.baixa

  const fonte = [
    dados.atualizadoAs ? `Atualizado às ${dados.atualizadoAs}` : 'Buscando dados…',
    CREDITO_OPEN_METEO,
    mare?.daTabua && CREDITO_MARINHA,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className={clsx(styles.grade, className)}>
      <ConditionTile
        rotulo="Ondas"
        valor={ondas ? numero(ondas.alturaM, 1) : SEM_VALOR}
        unidade={ondas ? 'm' : undefined}
        detalhe={ondas ? `Período de ${numero(ondas.periodoS, 1)} s` : SEM_DADOS}
        desenho={<Waves />}
        posicao="faixa"
      />
      <ConditionTile
        rotulo="Vento"
        valor={vento ? numero(vento.velocidadeKmh) : SEM_VALOR}
        unidade={vento ? 'km/h' : undefined}
        detalhe={
          vento
            ? `Do ${nomeDirecao(vento.direcaoGraus)} · rajadas de ${numero(vento.rajadaKmh)}\u00a0km/h`
            : SEM_DADOS
        }
        desenho={<WindRose direcaoGraus={vento?.direcaoGraus} />}
      />
      <ConditionTile
        rotulo={mare ? (descendo ? 'Próxima maré baixa' : 'Próxima maré alta') : 'Maré'}
        valor={proxima?.hora ?? SEM_VALOR}
        detalhe={
          mare ? (
            <>
              {descendo ? 'Descendo' : 'Subindo'}
              <span className={styles.soDeitada}> · {numero(mare.alturaM, 1)}&nbsp;m agora</span>
              {seguinte && ` · ${descendo ? 'alta' : 'baixa'} às ${seguinte.hora}`}
            </>
          ) : (
            SEM_DADOS
          )
        }
        desenho={
          <TideCurve
            proximaAlta={mare?.alta?.daquiAHoras ?? null}
            proximaBaixa={mare?.baixa?.daquiAHoras ?? null}
          />
        }
        posicao="faixa"
      />
      <ConditionTile
        rotulo="Tempo"
        valor={tempo ? numero(tempo.temperaturaC) : SEM_VALOR}
        unidade={tempo ? '°C' : undefined}
        detalhe={tempo ? `${tempo.texto} · sensação ${numero(tempo.sensacaoC)} °C` : SEM_DADOS}
        desenho={<Weather condicao={tempo?.condicao ?? 'nublado'} noite={tempo?.noite} />}
      />
      <ConditionTile
        rotulo="Índice UV"
        valor={uv !== null ? numero(uv) : SEM_VALOR}
        unidade={uv !== null ? nivelUv(uv) : undefined}
        detalhe={uv === null ? SEM_DADOS : uv >= 3 ? 'Use protetor e procure sombra' : 'Proteção solar básica'}
        desenho={<UvScale indice={uv ?? 0} />}
        posicao="regua"
      />
      <ConditionTile
        rotulo="Lua"
        valor={numero(lua.iluminacaoPct)}
        unidade="%"
        detalhe={lua.fase}
        desenho={<Moon iluminacaoPct={lua.iluminacaoPct} minguante={lua.minguante} />}
      />
      <p className={styles.fonte}>{fonte}</p>
    </div>
  )
}
