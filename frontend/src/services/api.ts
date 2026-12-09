// Comunicação com a API da placa (ESP32).
// Tudo que o painel lê da placa passa por aqui.

export type NivelRisco = 'BAIXO' | 'MODERADO' | 'ALTO'

// Resposta de GET /api/status (veja handleStatus() no .ino)
export type Status = {
  uptime: number // segundos desde que a placa ligou
  risco: NivelRisco
  agora: number // hora certa em segundos (UTC); 0 = a placa ainda não sincronizou
}

// Resposta de GET /api/painel (veja jsonPainel() no condicoes.h).
// Horas em segundos (UTC). Um bloco null = a placa ainda não tem esse dado.
export type Painel = {
  agora: number
  clima: {
    atualizado: number
    temperatura_c: number
    sensacao_c: number
    umidade_pct: number
    codigo_tempo: number // código WMO do Open-Meteo
    e_dia: boolean
    chuva_mm: number
    chuva_24h_mm: number
    vento_kmh: number
    rajada_kmh: number
    vento_direcao: number // de onde o vento vem, em graus
    uv: number
  } | null
  ondas: {
    atualizado: number
    altura_m: number
    periodo_s: number
    direcao: number
  } | null
  mare: {
    altura_m: number // na referência da tábua da Marinha
    acima_do_nivel_medio_m: number
    tendencia: 'subindo' | 'descendo'
    proxima_alta?: { hora: number; altura_m: number }
    proxima_baixa?: { hora: number; altura_m: number }
    fonte: 'tabua' | 'open-meteo'
    tabua_valida_ate?: number
  } | null
}

const TEMPO_LIMITE_MS = 3000

async function lerJson<T>(caminho: string): Promise<T> {
  const resposta = await fetch(caminho, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
  })
  if (!resposta.ok) {
    throw new Error(`A placa respondeu ${resposta.status}`)
  }
  return resposta.json()
}

export function buscarStatus(): Promise<Status> {
  return lerJson('/api/status')
}

export function buscarPainel(): Promise<Painel> {
  return lerJson('/api/painel')
}
