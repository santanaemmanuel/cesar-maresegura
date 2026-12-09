# Dicionário de dados: `dados_praias.json`

O arquivo é gerado por `coleta_dados_praias.py` e regravado por inteiro a cada chamada de `atualizar_dados()`. Ele não vai para o git; o `dados_praias.exemplo.json` mostra um exemplo real de saída. Um valor `null` significa que a fonte não forneceu aquele dado.

## 1. Estrutura geral

O que é igual para todos os locais aparece **uma vez só**, no bloco `geral`. Em `locais` fica apenas o que muda de um trecho para outro. Assim o arquivo fica menor (importante se a ESP32 for lê-lo) e não há dados repetidos.

```json
{
  "atualizado_em": "...",
  "regiao": "...",
  "data": "...",
  "hora": "...",
  "fuso_horario": "...",
  "dados_validos_em": { "meteorologia": "...", "marinha": "..." },
  "fonte": "...",
  "atribuicao": "...",
  "criterio_historico": "...",
  "geral": {
    "temperatura": { ... },
    "incidencia_solar": { ... },
    "vento": { ... },
    "altura_mare": { ... },
    "onda": { ... },
    "precipitacao": { ... },
    "fase_lua": { ... }
  },
  "locais": [ { ... }, { ... } ]
}
```

## 2. Chaves da raiz

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `atualizado_em` | texto (ISO 8601) | `2026-11-11T14:45:20-03:00` | Momento em que o script rodou, no horário local, com o deslocamento em relação ao UTC. |
| `regiao` | texto | `Boa Viagem e Piedade (Recife e Jaboatão dos Guararapes, PE)` | Nome da região configurada em `regiao.json`. |
| `data` | texto | `11/11/2026` | Data local da atualização, em `dd/mm/aaaa`. |
| `hora` | texto | `14:45:20` | Hora local da atualização, em `hh:mm:ss` (24 horas). |
| `fuso_horario` | texto | `America/Recife` | Fuso horário detectado pela API a partir das coordenadas. |
| `dados_validos_em.meteorologia` | texto (ISO 8601) | `2026-11-11T14:30` | Horário a que os dados de tempo se referem. O modelo atualiza a cada 15 minutos, então pode ser um pouco anterior a `atualizado_em`. |
| `dados_validos_em.marinha` | texto (ISO 8601) | `2026-11-11T14:30` | O mesmo, para os dados de maré e ondas. |
| `fonte` | texto | `Open-Meteo (Forecast API e Marine API); maré: Marinha do Brasil (DHN) - Tábuas das Marés` | Origem dos dados. A parte da maré só aparece quando ela vem da tábua da Marinha. |
| `atribuicao` | texto | `Dados meteorológicos e marinhos: Open-Meteo.com (CC BY 4.0) · Maré: Marinha do Brasil (DHN)` | Créditos das fontes (a licença do Open-Meteo exige o dele). **Toda tela que mostrar estes dados deve exibir este texto.** |
| `criterio_historico` | texto | — | Regra usada para distribuir os incidentes do CEMIT entre os locais (ver seção 5.2). |
| `geral` | objeto | — | Condições iguais para todos os locais (seção 4). |
| `locais` | lista | — | Um objeto por local de referência (seção 5). São 8, sempre na mesma ordem, de norte a sul: os 6 da tabela do guia de trechos, mais `Primeiro e Segundo Jardim de Boa Viagem (Trecho Norte)` e `Sul da Igrejinha (sentido Candeias)`. |

## 3. De onde vem cada grupo de dados

Os oito locais ficam em uma faixa de cerca de 9 km, menor que a grade dos modelos. Por isso, os dados não são consultados na coordenada de cada local, e sim em pontos de coleta compartilhados:

| Grupo | Ponto de coleta | Coordenadas | Onde fica no JSON |
| :--- | :--- | :--- | :--- |
| Temperatura, sol, vento, chuva | Pracinha de Boa Viagem | `-8.1322, -34.8998` | `geral` |
| Maré | Porto do Recife | `-8.0550, -34.8700` | `geral` |
| Ondas | Mar aberto ao largo de Boa Viagem e Piedade | `-8.1322, -34.8998` | `geral` |
| Fase da lua | Calculada no script | — | `geral` |
| Arrecifes e status do trecho | Guia de trechos (fixo no script) | — | `locais` |
| Histórico de acidentes | Camada de incidentes do CEMIT | — | `locais` |

**Por que as ondas vêm de um ponto só:** o modelo de ondas tem células de ~9 km e a mais próxima fica a cerca de 10 km da costa. Boa Viagem e Piedade caem na mesma célula, e o modelo não representa o bloqueio das ondas pelos arrecifes. Consultar dois pontos devolvia números idênticos. A diferença real entre os trechos vem de `arrecifes`, `status` e `historico_acidente`, que são próprios de cada local.

**Para usar o projeto em outra praia:** edite `coleta-dados/regiao.json`, sem mexer no script:

- `pontos_coleta`: coordenadas de onde buscar clima, maré e ondas da nova região;
- `locais`: os trechos da nova praia, com `status` e `arrecifes` de cada um;
- `nomes_cemit_por_extenso`: apelidos usados pelo CEMIT (pode ficar `{}`).
- `apelido` (em cada local, opcional): nome curto que o painel do totem mostra no mapa da orla. Não vai para o `dados_praias.json`.

O formato do `dados_praias.json` não muda. O histórico do CEMIT só cobre praias de Pernambuco com registro de incidentes; em outros lugares os totais vêm `0`.

## 4. Bloco `geral`

### 4.1 `temperatura`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `atual_c` | °C | `28.2` | Temperatura do ar a 2 m do solo. |
| `sensacao_termica_c` | °C | `30.5` | Sensação térmica, que combina temperatura, umidade, vento e radiação solar. |
| `umidade_relativa_pct` | % | `70` | Umidade relativa do ar a 2 m do solo. |

### 4.2 `incidencia_solar`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `indice_uv` | índice | `4.9` | Índice ultravioleta. Referência da OMS: 0–2 baixo, 3–5 moderado, 6–7 alto, 8–10 muito alto, 11+ extremo. |
| `radiacao_solar_w_m2` | W/m² | `546.0` | Radiação solar que chega ao solo. É `0` à noite. |
| `e_dia` | verdadeiro/falso | `true` | `true` se é dia no local, `false` se é noite. |

### 4.3 `vento`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `velocidade_kmh` | km/h | `19.0` | Velocidade média do vento a 10 m do solo. |
| `rajada_kmh` | km/h | `44.3` | Rajada máxima a 10 m do solo. |
| `direcao_graus` | graus | `127` | Direção de onde o vento vem: 0 = norte, 90 = leste, 180 = sul, 270 = oeste. |

### 4.4 `altura_mare`

A maré vem da **tábua de marés da Marinha** do porto mais próximo (`tabuas` no `regiao.json`), a mesma que guarda-vidas e pescadores usam. Ela mede a partir do zero da tábua, então os valores nunca ficam negativos. Se não houver tábua para a data (por exemplo, virou o ano e a nova ainda não foi gerada), a maré vem do Open-Meteo; veja `fonte` e `referencia`.

| Chave | Tipo / unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `altura_m` | m | `0.48` | Altura atual da maré. Com a tábua, é estimada entre a maré alta e a baixa pela regra do cosseno. |
| `acima_do_nivel_medio_m` | m | `-0.80` | Quanto a maré está acima (positivo) ou abaixo (negativo) do nível médio do mar. Serve para comparar regiões com tábuas diferentes. |
| `referencia` | texto | `zero da tábua da Marinha (nível médio: 1.28 m)` | De onde a altura é medida. Sem tábua: `aproximação da tábua do porto (Open-Meteo ajustado)` ou, sem `ajuste_open_meteo`, `nível médio do mar (MSL)` (aí a maré baixa fica negativa). |
| `tendencia` | texto | `subindo` ou `descendo` | Sentido da maré agora. |
| `proxima_preamar.hora` | texto | `08/12/2026 03:12` | Horário da próxima maré alta. Com a tábua é exato; com o Open-Meteo a precisão é de 1 hora. |
| `proxima_preamar.altura_m` | m | `2.11` | Altura prevista nessa maré alta. |
| `proxima_baixa_mar.hora` | texto | `08/12/2026 09:21` | Horário da próxima maré baixa. |
| `proxima_baixa_mar.altura_m` | m | `0.48` | Altura prevista nessa maré baixa. |
| `ponto_coleta` | texto | `Porto do Recife` | Porto da tábua (ou ponto consultado no Open-Meteo). |
| `fonte` | texto | `Marinha do Brasil (DHN) - Tábuas das Marés` | `Open-Meteo (Marine API)` quando não há tábua. |
| `tabua_valida_ate` | texto | `31/12/2026` | Último dia coberto pela tábua; `null` quando a maré veio do Open-Meteo. |

### 4.5 `onda`

| Chave | Tipo / unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `altura_m` | m | `1.32` | Altura significativa das ondas no mar aberto (média do terço mais alto). |
| `direcao_graus` | graus | `125` | Direção de onde as ondas vêm, na mesma convenção do vento. |
| `periodo_s` | s | `6.3` | Intervalo médio entre duas ondas. |
| `ponto_coleta` | texto | `Mar aberto ao largo de Boa Viagem e Piedade` | Ponto usado para consultar as ondas (ver seção 3). |

### 4.6 `precipitacao` e `fase_lua`

| Chave | Unidade | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `precipitacao.atual_mm` | mm | `0.1` | Chuva no intervalo atual do modelo (15 minutos). |
| `precipitacao.acumulado_24h_mm` | mm | `6.2` | Soma da chuva nas 24 horas anteriores ao horário dos dados. |
| `fase_lua.fase` | texto | `Lua Nova` | Uma de oito fases: Lua Nova, Lua Crescente, Quarto Crescente, Crescente Gibosa, Lua Cheia, Minguante Gibosa, Quarto Minguante, Lua Minguante. |
| `fase_lua.idade_dias` | dias | `1.8` | Dias desde a última lua nova, de 0 a 29,5. |
| `fase_lua.iluminacao_pct` | % | `3.7` | Parte do disco lunar iluminada: 0 na lua nova, 100 na lua cheia. |

A fase da lua é calculada pelo ciclo médio de 29,53 dias, não vem de API. O erro pode chegar a algumas horas.

## 5. Cada item de `locais`

### 5.1 Identificação e características do trecho

| Chave | Tipo | Exemplo | Significado |
| :--- | :--- | :--- | :--- |
| `nome` | texto | `Postos 6 a 8 (Padaria Boa Viagem)` | Nome do local de referência. Seis vêm da tabela do guia de trechos; os dois das pontas foram acrescentados a partir dos trechos de mar aberto citados no guia. |
| `praia` | texto | `Boa Viagem` ou `Piedade` | Praia onde o local fica. |
| `municipio` | texto | `Recife` ou `Jaboatão dos Guararapes` | Município da praia. |
| `status` | texto | `Piscinas naturais na maré baixa` | Característica do trecho segundo o guia (piscinas naturais, limite dos arrecifes, área interditada). É fixo, não vem da API. |
| `latitude` | número | `-8.1165` | Latitude do local, em graus decimais. Negativo indica sul. Nos dois locais das pontas, é o centro dos incidentes registrados pelo CEMIT ali, não um endereço oficial. |
| `longitude` | número | `-34.8926` | Longitude do local, em graus decimais. Negativo indica oeste. |
| `arrecifes` | verdadeiro/falso | `true` | `true` nos trechos protegidos pela barreira de arrecifes de Boa Viagem; `false` nos trechos de mar aberto (Piedade e Primeiro e Segundo Jardim de Boa Viagem). É fixo, não vem da API. |

### 5.2 `historico_acidente`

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
