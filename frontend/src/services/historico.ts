// Histórico de incidentes com tubarão por trecho (CEMIT), gerado pela coleta
// de dados (coleta-dados/historico_incidentes.json). Entra no painel no build:
// muda pouco, então a placa não precisa buscar.
import historico from '../../../coleta-dados/historico_incidentes.json'

type Registro = {
  total_incidentes: number
  ultimo_incidente: { data: string; local: string | null } | null
} | null

const locais = historico.locais as Record<string, Registro>

// Frase curta para o painel de risco, ou null se o trecho não tem histórico.
export function textoHistorico(nomeTrecho: string): string | null {
  const registro = locais[nomeTrecho]
  if (!registro) return null
  const total = registro.total_incidentes
  if (total === 0) return 'Nenhum incidente com tubarão registrado neste trecho'
  const ultimo = registro.ultimo_incidente?.data
  return (
    `${total} ${total === 1 ? 'incidente' : 'incidentes'} com tubarão ` +
    `${total === 1 ? 'registrado' : 'registrados'} neste trecho` +
    (ultimo ? ` · ${total === 1 ? 'em' : 'último em'} ${ultimo}` : '')
  )
}
