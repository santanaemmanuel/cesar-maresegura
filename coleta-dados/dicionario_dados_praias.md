# Dicionário de dados: `dados_praias.json`

O arquivo é gerado por `coleta_dados_praias.py` e regravado por inteiro a cada chamada de `atualizar_dados()`. Ele não vai para o git; o `dados_praias.exemplo.json` mostra um exemplo real de saída. Um valor `null` significa que a fonte não forneceu aquele dado.

## 1. Estrutura geral

```json
{
  "atualizado_em": "...",
  "fuso_horario": "...",
  "dados_validos_em": { "meteorologia": "...", "marinha": "..." },
  "fonte": "...",
  "criterio_historico": "...",
  "locais": [ { ... }, { ... } ]
}
```

## 2. Chaves da raiz

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `atualizado_em` | texto (ISO 8601) | `2026-11-11T14:45:20-03:00` | Momento em que o script rodou, no horário local, com o deslocamento em relação ao UTC. |
| `fuso_horario` | texto | `America/Recife` | Fuso horário detectado pela API a partir das coordenadas. |
| `dados_validos_em.meteorologia` | texto (ISO 8601) | `2026-11-11T14:30` | Horário a que os dados de tempo se referem. O modelo atualiza a cada 15 minutos, então pode ser um pouco anterior a `atualizado_em`. |
| `dados_validos_em.marinha` | texto (ISO 8601) | `2026-11-11T14:30` | O mesmo, para os dados de maré e ondas. |
| `fonte` | texto | `Open-Meteo (Forecast API e Marine API)` | Origem dos dados de clima, maré e ondas. |
| `criterio_historico` | texto | — | Regra usada para distribuir os incidentes do CEMIT entre os locais (ver seção 4.9). |
| `locais` | lista | — | Um objeto por local de referência. São 8, sempre na mesma ordem, de norte a sul: os 6 da tabela do guia de trechos, mais `Primeiro e Segundo Jardim de Boa Viagem (Trecho Norte)` e `Sul da Igrejinha (sentido Candeias)`. |

## 3. De onde vem cada grupo de dados

Os oito locais ficam em uma faixa de cerca de 9 km, da ordem da grade dos modelos. Por isso, os dados não são consultados na coordenada de cada local, e sim em pontos de coleta compartilhados:

| Grupo | Ponto de coleta | Coordenadas | Varia entre os locais? |
| :--- | :--- | :--- | :--- |
| Temperatura, sol, vento, chuva | Pracinha de Boa Viagem | `-8.1322, -34.8998` | Não, é igual nos 8. |
| Maré | Porto do Recife | `-8.0550, -34.8700` | Não, é igual nos 8. |
| Ondas, Zona A | Boa Viagem (Pracinha) | `-8.1322, -34.8998` | Igual nos 4 locais com arrecifes de Boa Viagem. |
| Ondas, Zona B | Piedade (centro do trecho interditado) | `-8.1610, -34.9120` | Igual nos 3 locais de Piedade e no Primeiro e Segundo Jardim de Boa Viagem, que também é mar aberto. |
| Fase da lua | Calculada no script | — | Não, é igual nos 8. |
| Histórico de acidentes | Camada de incidentes do CEMIT | — | Sim, é próprio de cada local. |

## 4. Chaves de cada item de `locais`

### 4.1 Identificação

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `nome` | texto | `Postos 6 a 8 (Padaria Boa Viagem)` | Nome do local de referência. Seis vêm da tabela do guia de trechos; os dois das pontas foram acrescentados a partir dos trechos de mar aberto citados no guia. |
| `praia` | texto | `Boa Viagem` ou `Piedade` | Praia onde o local fica. |
| `municipio` | texto | `Recife` ou `Jaboatão dos Guararapes` | Município da praia. |
| `status` | texto | `Piscinas naturais na maré baixa` | Característica do trecho segundo o guia (piscinas naturais, limite dos arrecifes, área interditada). É fixo, não vem da API. |
| `latitude` | número | `-8.1165` | Latitude do local, em graus decimais. Negativo indica sul. Nos dois locais das pontas, é o centro dos incidentes registrados pelo CEMIT ali, não um endereço oficial. |
| `longitude` | número | `-34.8926` | Longitude do local, em graus decimais. Negativo indica oeste. |

### 4.2 Data e hora

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `data` | texto | `11/11/2026` | Data local da atualização, em `dd/mm/aaaa`. |
| `hora` | texto | `14:45:20` | Hora local da atualização, em `hh:mm:ss` (24 horas). |

### 4.3 `temperatura`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `atual_c` | °C | `28.2` | Temperatura do ar a 2 m do solo. |
| `sensacao_termica_c` | °C | `30.5` | Sensação térmica, que combina temperatura, umidade, vento e radiação solar. |
| `umidade_relativa_pct` | % | `70` | Umidade relativa do ar a 2 m do solo. |

### 4.4 `incidencia_solar`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `indice_uv` | índice | `4.9` | Índice ultravioleta. Referência da OMS: 0–2 baixo, 3–5 moderado, 6–7 alto, 8–10 muito alto, 11+ extremo. |
| `radiacao_solar_w_m2` | W/m² | `546.0` | Radiação solar que chega ao solo. É `0` à noite. |
| `e_dia` | verdadeiro/falso | `true` | `true` se é dia no local, `false` se é noite. |

### 4.5 `vento`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `velocidade_kmh` | km/h | `19.0` | Velocidade média do vento a 10 m do solo. |
| `rajada_kmh` | km/h | `44.3` | Rajada máxima a 10 m do solo. |
| `direcao_graus` | graus | `127` | Direção de onde o vento vem: 0 = norte, 90 = leste, 180 = sul, 270 = oeste. |

### 4.6 `altura_mare`

| Chave | Tipo / unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `altura_m` | m | `0.65` | Altura atual do mar em relação ao nível médio. |
| `referencia` | texto | `nível médio do mar (MSL)` | Referência da altura. Não é a mesma da tábua de marés da Marinha, que mede a partir do nível mais baixo; por isso aqui a maré baixa aparece negativa. |
| `tendencia` | texto | `subindo` ou `descendo` | Sentido da maré na próxima hora. |
| `proxima_preamar.hora` | texto | `11/11/2026 16:00` | Horário da próxima maré alta. A precisão é de 1 hora. |
| `proxima_preamar.altura_m` | m | `0.99` | Altura prevista nessa maré alta. |
| `proxima_baixa_mar.hora` | texto | `11/11/2026 23:00` | Horário da próxima maré baixa. A precisão é de 1 hora. |
| `proxima_baixa_mar.altura_m` | m | `-0.71` | Altura prevista nessa maré baixa. |
| `ponto_coleta` | texto | `Porto do Recife` | Ponto usado para consultar a maré. |

### 4.7 `onda`

| Chave | Tipo / unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `altura_m` | m | `1.32` | Altura significativa das ondas (média do terço mais alto). |
| `direcao_graus` | graus | `125` | Direção de onde as ondas vêm, na mesma convenção do vento. |
| `periodo_s` | s | `6.3` | Intervalo médio entre duas ondas. |
| `zona` | texto | `A` ou `B` | Zona oceanográfica do local: `A` para os trechos com arrecifes de Boa Viagem, `B` para os trechos de mar aberto (Piedade e Primeiro e Segundo Jardim de Boa Viagem). |
| `tipo_trecho` | texto | `Com arrecifes` ou `Mar aberto` | Característica da zona. |
| `ponto_coleta` | texto | `Boa Viagem (Pracinha)` | Ponto usado para consultar as ondas. |

Os valores vêm de um modelo de mar aberto, cuja célula mais próxima fica a alguns quilômetros da costa. Hoje as duas zonas caem na mesma célula, então os números saem iguais, e o modelo não representa o bloqueio das ondas pelos arrecifes.

### 4.8 `precipitacao` e `fase_lua`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `precipitacao.atual_mm` | mm | `0.1` | Chuva no intervalo atual do modelo (15 minutos). |
| `precipitacao.acumulado_24h_mm` | mm | `6.2` | Soma da chuva nas 24 horas anteriores ao horário dos dados. |
| `fase_lua.fase` | texto | `Lua Nova` | Uma de oito fases: Lua Nova, Crescente Côncava, Quarto Crescente, Crescente Gibosa, Lua Cheia, Minguante Gibosa, Quarto Minguante, Minguante Côncava. |
| `fase_lua.idade_dias` | dias | `1.8` | Dias desde a última lua nova, de 0 a 29,5. |
| `fase_lua.iluminacao_pct` | % | `3.7` | Parte do disco lunar iluminada: 0 na lua nova, 100 na lua cheia. |

A fase da lua é calculada pelo ciclo médio de 29,53 dias, não vem de API. O erro pode chegar a algumas horas.

### 4.9 `historico_acidente`

Vem da camada pública de incidentes com tubarões do CEMIT, a mesma do painel Monituba, e é consultada a cada atualização.

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `total_incidentes` | número | `12` | Incidentes atribuídos a este local desde 1992. |
| `ultimo_incidente.data` | texto | `01/06/2026` | Data do incidente mais recente atribuído a este local. |
| `ultimo_incidente.local` | texto | `Em frente ao Quiosque 19` | Ponto de referência registrado pelo CEMIT para esse incidente. O texto vem como o CEMIT escreveu, exceto "1 Jardim" e "2 Jardim", que o script grava como `Primeiro Jardim de Boa Viagem` e `Segundo Jardim de Boa Viagem`. |
| `total_incidentes_praia` | número | `25` | Incidentes na praia inteira (Boa Viagem ou Piedade). É igual em todos os locais da mesma praia. |
| `ultimo_incidente_praia.data` | texto | `01/06/2026` | Data do incidente mais recente na praia inteira. |
| `ultimo_incidente_praia.local` | texto | `Em frente ao Quiosque 19` | Ponto de referência desse incidente. |

Como ler esses números:

- **Critério de atribuição:** cada incidente da praia vai para o local de referência mais próximo, sem limite de distância. A soma de `total_incidentes` dos locais é igual a `total_incidentes_praia`.
- **Distância:** com os oito locais, quase todos os incidentes ficam a menos de 500 m do local que os recebe.
- **Local sem incidentes:** `total_incidentes` vem `0` e `ultimo_incidente` vem `null`.
- **Serviço do CEMIT fora do ar:** o script mantém o histórico da gravação anterior. Se não houver gravação anterior, `historico_acidente` inteiro vem `null`.
