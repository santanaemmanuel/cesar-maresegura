// Trechos da orla, lidos de coleta-dados/regiao.json (o mesmo arquivo da coleta de dados).
// Para mudar a praia ou os trechos, edite o regiao.json: o painel acompanha no próximo build.
import regiao from '../../../coleta-dados/regiao.json'
import { TRECHO_DO_TOTEM } from '../config'

export type Trecho = {
  indice: number
  nome: string // nome completo, igual ao regiao.json
  titulo: string // parte do nome antes dos parênteses
  detalhe: string // texto entre parênteses (ex.: "Quiosques 36-37"), ou ''
  apelido: string // nome curto para o mapa da orla (campo "apelido" do regiao.json, ou o título)
  praia: string
  municipio: string
  status: string
  arrecifes: boolean
}

// "Pracinha de Boa Viagem (Quiosques 36-37)" -> ["Pracinha de Boa Viagem", "Quiosques 36-37"]
function separarNome(nome: string): [string, string] {
  const partes = nome.match(/^(.*?)\s*\((.*)\)\s*$/)
  return partes ? [partes[1], partes[2]] : [nome, '']
}

export const NOME_REGIAO: string = regiao.nome

export const TRECHOS: Trecho[] = regiao.locais.map((local, indice) => {
  const [titulo, detalhe] = separarNome(local.nome)
  return {
    indice,
    nome: local.nome,
    titulo,
    detalhe,
    apelido: (local as { apelido?: string }).apelido ?? titulo,
    praia: local.praia,
    municipio: local.municipio,
    status: local.status,
    arrecifes: local.arrecifes,
  }
})

const encontrado = TRECHOS.findIndex((t) => t.nome === TRECHO_DO_TOTEM)
if (encontrado < 0) {
  console.warn(`TRECHO_DO_TOTEM "${TRECHO_DO_TOTEM}" não existe em regiao.json; usando o primeiro trecho.`)
}

// Posição do trecho do totem na lista (trecho inicial da tela).
export const INDICE_DO_TOTEM = encontrado < 0 ? 0 : encontrado
