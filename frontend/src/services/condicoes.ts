// Transforma a resposta da placa (/api/painel) no que os quadros da tela mostram.
import type { Painel } from './api'
import type { CondicaoTempo } from '../components/Illustrations/Illustrations'
import { faseDaLua, type FaseLua } from './lua'
import { horaCurta } from './formatos'

export type EventoMare = {
  hora: string // "16:02"
  daquiAHoras: number // quanto falta, em horas
  alturaM: number
}

// Um bloco null = sem esse dado agora (o quadro mostra "—").
export type Condicoes = {
  ondas: { alturaM: number; periodoS: number } | null
  vento: { velocidadeKmh: number; rajadaKmh: number; direcaoGraus: number } | null
  mare: {
    tendencia: 'subindo' | 'descendo'
    alturaM: number
    alta: EventoMare | null
    baixa: EventoMare | null
    daTabua: boolean
  } | null
  tempo: { condicao: CondicaoTempo; texto: string; noite: boolean; temperaturaC: number; sensacaoC: number } | null
  uv: number | null
  lua: FaseLua
  atualizadoAs: string | null // hora da última atualização do tempo e das ondas
  desatualizado: boolean // a placa está sem dados novos há mais de DESATUALIZADO_APOS_MIN
}

// A placa atualiza a cada 15 min; sem dado novo por 3 atualizações, a tela avisa.
const DESATUALIZADO_APOS_MIN = 45

// Códigos WMO usados pelo Open-Meteo -> desenho + texto
function tempoDoCodigo(codigo: number): { condicao: CondicaoTempo; texto: string } {
  if (codigo === 0) return { condicao: 'sol', texto: 'Céu limpo' }
  if (codigo === 1) return { condicao: 'sol', texto: 'Poucas nuvens' }
  if (codigo === 2) return { condicao: 'parcial', texto: 'Parcialmente nublado' }
  if (codigo === 3) return { condicao: 'nublado', texto: 'Nublado' }
  if (codigo === 45 || codigo === 48) return { condicao: 'nublado', texto: 'Neblina' }
  if (codigo >= 51 && codigo <= 57) return { condicao: 'chuva', texto: 'Garoa' }
  if (codigo >= 80 && codigo <= 82) return { condicao: 'chuva', texto: 'Pancadas de chuva' }
  if (codigo >= 95) return { condicao: 'chuva', texto: 'Trovoada' }
  return { condicao: 'chuva', texto: 'Chuva' }
}

function evento(e: { hora: number; altura_m: number } | undefined, agora: Date): EventoMare | null {
  if (!e) return null
  return {
    hora: horaCurta(new Date(e.hora * 1000)),
    daquiAHoras: (e.hora * 1000 - agora.getTime()) / 3_600_000,
    alturaM: e.altura_m,
  }
}

export function montarCondicoes(painel: Painel | null, agora: Date): Condicoes {
  const clima = painel?.clima ?? null
  const ondas = painel?.ondas ?? null
  const mare = painel?.mare ?? null
  const atualizado = Math.min(clima?.atualizado ?? Infinity, ondas?.atualizado ?? Infinity)

  return {
    ondas: ondas && { alturaM: ondas.altura_m, periodoS: ondas.periodo_s },
    vento: clima && { velocidadeKmh: clima.vento_kmh, rajadaKmh: clima.rajada_kmh, direcaoGraus: clima.vento_direcao },
    mare: mare && {
      tendencia: mare.tendencia,
      alturaM: mare.altura_m,
      alta: evento(mare.proxima_alta, agora),
      baixa: evento(mare.proxima_baixa, agora),
      daTabua: mare.fonte === 'tabua',
    },
    tempo: clima && {
      ...tempoDoCodigo(clima.codigo_tempo),
      noite: !clima.e_dia,
      temperaturaC: clima.temperatura_c,
      sensacaoC: clima.sensacao_c,
    },
    uv: clima && clima.uv,
    lua: faseDaLua(agora),
    atualizadoAs: Number.isFinite(atualizado) ? horaCurta(new Date(atualizado * 1000)) : null,
    desatualizado:
      Number.isFinite(atualizado) && (agora.getTime() / 1000 - atualizado) / 60 > DESATUALIZADO_APOS_MIN,
  }
}
