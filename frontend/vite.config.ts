import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { gzipSync } from 'node:zlib'
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Endereço da placa na rede. Usado só no `npm run dev`:
// as chamadas para /api são repassadas para a ESP32 de verdade.
// Se o esp32.local não funcionar na sua rede, use o IP do Serial Monitor:
//   $env:ESP32_URL="http://172.26.64.90"; npm run dev
const ESP32 = process.env.ESP32_URL ?? 'http://esp32.local'

// Botões da placa: canal de eventos na porta 81 da mesma placa.
const ESP32_EVENTOS = (() => {
  const url = new URL(ESP32)
  url.port = '81'
  return url.origin
})()

// Pasta do sketch que é enviada pelo "Upload LittleFS".
const DATA_DIR = resolve(import.meta.dirname, '../data')

// Troca os .js/.css do build pela versão comprimida (.gz), ~3x menor.
// O servidor da ESP32 entrega o .gz sozinho quando o navegador pede o .js/.css.
function gzipParaEsp32(): Plugin {
  return {
    name: 'gzip-para-esp32',
    apply: 'build',
    closeBundle() {
      const pasta = join(DATA_DIR, 'assets')
      for (const nome of readdirSync(pasta)) {
        if (!/\.(js|css)$/.test(nome)) continue
        const arquivo = join(pasta, nome)
        writeFileSync(`${arquivo}.gz`, gzipSync(readFileSync(arquivo), { level: 9 }))
        unlinkSync(arquivo)
      }
    },
  }
}

// Arquivos que a PLACA lê (não a tela), em data/placa/:
//   config.json: do regiao.json: pontos de coleta (onde buscar tempo, ondas e maré),
//                fuso, trecho do totem e arrecifes de cada trecho (para o risco)
//   mare.txt:    marés das tábuas da Marinha, uma por linha: "<hora UTC em s> <altura em cm>"
// Assim a placa acompanha o regiao.json e as tábuas sem mudar o código dela.
const COLETA_DIR = resolve(import.meta.dirname, '../coleta-dados')

type Ponto = { latitude: number; longitude: number }
type Tabua = { fuso_utc: string; nivel_medio_m: number; eventos: [string, number][] }

function arquivosDaPlaca(): Plugin {
  return {
    name: 'arquivos-da-placa',
    apply: 'build',
    closeBundle() {
      const regiao = JSON.parse(readFileSync(join(COLETA_DIR, 'regiao.json'), 'utf-8'))
      const { meteorologia, onda, mare } = regiao.pontos_coleta as Record<string, Ponto & Record<string, unknown>>
      const ponto = (p: Ponto) => ({ latitude: p.latitude, longitude: p.longitude })
      const ajuste = (mare.ajuste_open_meteo ?? {}) as { altura_m?: number; atraso_min?: number }
      const locais = regiao.locais as { nome: string; arrecifes: boolean }[]
      const totem = locais.findIndex((l) => l.nome === regiao.trecho_do_totem)
      if (totem < 0) {
        throw new Error(`"trecho_do_totem" (${regiao.trecho_do_totem}) não existe em "locais" do regiao.json`)
      }
      const config = {
        meteorologia: ponto(meteorologia),
        onda: ponto(onda),
        mare: { ...ponto(mare), ajuste_m: ajuste.altura_m ?? 0, atraso_min: ajuste.atraso_min ?? 0 },
        fuso_utc_min: Math.round((regiao.fuso_utc_horas ?? 0) * 60),
        trecho_do_totem: totem, // posição na lista "locais"
        arrecifes: locais.map((l) => (l.arrecifes ? 1 : 0)), // na mesma ordem de "locais"
      }

      const tabuas = ((mare.tabuas ?? []) as string[]).map(
        (arquivo) => JSON.parse(readFileSync(join(COLETA_DIR, arquivo), 'utf-8')) as Tabua,
      )
      const linhas = tabuas
        .flatMap((t) => t.eventos.map(([hora, m]) => [Date.parse(`${hora}:00${t.fuso_utc}`) / 1000, Math.round(m * 100)]))
        .sort((a, b) => a[0] - b[0])
        .map(([s, cm]) => `${s} ${cm}`)
      const nivelMedio = tabuas.at(-1)?.nivel_medio_m ?? 0

      const pasta = join(DATA_DIR, 'placa')
      mkdirSync(pasta, { recursive: true })
      writeFileSync(join(pasta, 'config.json'), JSON.stringify(config))
      writeFileSync(join(pasta, 'mare.txt'), [`nivel_medio_m ${nivelMedio}`, ...linhas, ''].join('\n'))
    },
  }
}

export default defineConfig({
  plugins: [react(), gzipParaEsp32(), arquivosDaPlaca()],
  build: {
    outDir: DATA_DIR,
    emptyOutDir: true,
  },
  server: {
    // Permite importar coleta-dados/regiao.json, que fica fora da pasta frontend/
    fs: {
      allow: ['..'],
    },
    proxy: {
      '/api': ESP32,
      '/eventos': ESP32_EVENTOS,
    },
  },
})
