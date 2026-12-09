// Desenhos dos quadros de condições. Todos são SVG simples, desenhados pelo
// navegador: nenhuma imagem para a ESP32 entregar.
import styles from './Illustrations.module.css'

// ---------------------------------------------------------------- Ondas
export function Waves() {
  return (
    <svg className={styles.cheio} viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 30C20 10 40 10 55 26c7 8 15 4 20-4 20-18 45-16 60 2 7 8 15 6 20-2 17-18 35-14 45-2v50H0Z" fill="var(--azul-agua)" />
      <path d="M0 44c25-14 45-14 65-2s40 10 60-2 45-10 75 4v26H0Z" fill="var(--azul-claro)" />
      <path d="M0 58c30-8 55-8 80 0s50 6 75-2 35-4 45 0v14H0Z" fill="var(--azul)" />
    </svg>
  )
}

// ---------------------------------------------------------------- Vento
// A seta aponta para onde o vento VAI (vem de `direcaoGraus`). Sem direção, sem seta.
export function WindRose({ direcaoGraus }: { direcaoGraus?: number }) {
  return (
    <svg className={styles.cheio} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="var(--cinza-claro)" stroke="var(--linha)" strokeWidth="2" />
      <text x="40" y="17" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--apagado)">N</text>
      {direcaoGraus !== undefined && (
        <g transform={`rotate(${direcaoGraus + 180} 40 40)`}>
          <path d="M40 16 48 46 40 40 32 46Z" fill="var(--azul)" />
          <rect x="38" y="40" width="4" height="22" rx="2" fill="var(--azul)" />
        </g>
      )}
    </svg>
  )
}

// ---------------------------------------------------------------- Maré
// Forma da maré (semidiurna, ~12h25) de 6 h antes a 12 h depois de agora.
// Marca "agora" e a próxima maré baixa. Sem números no eixo: só a forma.
// As horas são contadas a partir de agora (proximaAlta = 2.5 -> daqui a 2h30).
const CICLO_MARE_H = 12.42

export function TideCurve({ proximaAlta, proximaBaixa }: { proximaAlta: number | null; proximaBaixa: number | null }) {
  const agora = 0
  const inicio = agora - 6
  const janela = 18
  const alta = proximaAlta ?? (proximaBaixa ?? 0) + CICLO_MARE_H / 2
  const baixa = proximaBaixa ?? alta + CICLO_MARE_H / 2
  const x = (h: number) => ((h - inicio) / janela) * 200
  const y = (h: number) => 36 - 24 * Math.cos((2 * Math.PI * (h - alta)) / CICLO_MARE_H)
  const pontos = Array.from({ length: 37 }, (_, i) => inicio + (i * janela) / 36)
  const linha = pontos.map((h, i) => `${i ? 'L' : 'M'}${x(h).toFixed(1)} ${y(h).toFixed(1)}`).join('')
  return (
    <svg className={styles.cheio} viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${linha}V70H0Z`} fill="var(--azul-nevoa)" />
      <path d={linha} fill="none" stroke="var(--azul-claro)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      <line x1={x(agora)} y1="0" x2={x(agora)} y2="70" stroke="var(--tinta)" strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      <circle cx={x(agora)} cy={y(agora)} r="5" fill="var(--tinta)" />
      <circle cx={x(baixa)} cy={y(baixa)} r="5" fill="#fff" stroke="var(--azul-claro)" strokeWidth="3" />
    </svg>
  )
}

// ---------------------------------------------------------------- Tempo
export type CondicaoTempo = 'sol' | 'parcial' | 'nublado' | 'chuva'

// À noite, a lua aparece no lugar do sol.
export function Weather({ condicao, noite = false }: { condicao: CondicaoTempo; noite?: boolean }) {
  const temSol = condicao === 'sol' || condicao === 'parcial'
  const temNuvem = condicao !== 'sol'
  const solX = condicao === 'sol' ? 50 : 36
  const raios = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    const p = (r: number) => `${(solX + r * Math.cos(a)).toFixed(1)} ${(30 + r * Math.sin(a)).toFixed(1)}`
    return `M${p(20)}L${p(26)}`
  }).join('')
  return (
    <svg className={styles.cheio} viewBox="0 0 100 80" aria-hidden="true">
      {temSol && !noite && (
        <g>
          <path d={raios} stroke="var(--sol)" strokeWidth="4" strokeLinecap="round" />
          <circle cx={solX} cy="30" r="15" fill="var(--sol)" />
        </g>
      )}
      {temSol && noite && (
        <path
          d={`M${solX + 4} 10a20 20 0 1 0 14 30 16 16 0 0 1-14-30Z`}
          fill="#f1efe4"
          stroke="#8a99a3"
          strokeWidth="2"
        />
      )}
      {temNuvem && (
        <path
          d="M28 66h50a14 14 0 0 0-2-28 18 18 0 0 0-34-4 13 13 0 0 0-14 32Z"
          fill={condicao === 'chuva' ? '#c4cfd6' : 'var(--cinza-claro)'}
          stroke="#8a99a3"
          strokeWidth="2"
        />
      )}
      {condicao === 'chuva' && (
        <path d="m40 72-4 8m18-8-4 8m18-8-4 8" stroke="var(--azul-claro)" strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  )
}

// ---------------------------------------------------------------- Índice UV
const CORES_UV = ['#3aa655', '#3aa655', '#3aa655', '#f2c500', '#f2c500', '#f2c500', '#f08a00', '#f08a00', '#d7263d', '#d7263d', '#7b3fbf']

export function UvScale({ indice }: { indice: number }) {
  const aceso = Math.round(indice)
  return (
    <div className={styles.uv} aria-hidden="true">
      {CORES_UV.map((cor, i) => (
        <span key={i} style={{ background: cor, opacity: i < aceso ? 1 : 0.25 }} />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Lua
// Desenha a parte iluminada a partir da % (0 = nova, 100 = cheia).
// Crescente: iluminada à direita; minguante: à esquerda (vista do hemisfério norte,
// a mesma convenção dos calendários lunares).
export function Moon({ iluminacaoPct, minguante }: { iluminacaoPct: number; minguante: boolean }) {
  const f = iluminacaoPct / 100
  const r = 34
  const rx = (Math.abs(1 - 2 * f) * r).toFixed(1)
  const borda = minguante ? 0 : 1
  const curva = f < 0.5 ? (minguante ? 1 : 0) : (minguante ? 0 : 1)
  const iluminada = `M40 ${40 - r}A${r} ${r} 0 0 ${borda} 40 ${40 + r}A${rx} ${r} 0 0 ${curva} 40 ${40 - r}Z`
  return (
    <svg className={styles.cheio} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r={r} fill="#1d3447" />
      {f > 0.01 && <path d={iluminada} fill="#f1efe4" />}
    </svg>
  )
}
