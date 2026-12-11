# cesar-maresegura

Projeto em Arduino para a cadeira de Projetos 1.

Totem **Maré Segura**: uma ESP32 busca as condições do mar, calcula o risco de banho de cada trecho da orla, acende as lâmpadas de risco (relés), lê os botões e serve um painel web.

## Estrutura

```
cesar-maresegura/
├── cesar-maresegura.ino   ← código da placa (servidor web, botões, relés)
├── condicoes.h            ← placa busca hora, tempo, ondas e maré sozinha
├── mare.h                 ← cálculo da maré pela tábua (C++ puro)
├── risco.h                ← fórmula do risco (C++ puro; todos os pontos ficam no topo)
├── vigia.h                ← Wi-Fi que reconecta sozinho e reinício se travar
├── partitions.csv         ← divisão da memória da placa (2 MB de programa)
├── secrets.example.h      ← modelo das credenciais do Wi-Fi
├── secrets.h              ← suas credenciais (NÃO vai para o git)
├── coleta-dados/          ← script Python que coleta clima, maré, ondas e acidentes
│   ├── coleta_dados_praias.py
│   ├── regiao.json                ← praia, pontos de coleta e trechos (edite para mudar de lugar)
│   ├── tabua_mare.py + tabuas/    ← tábua de marés da Marinha (PDF -> JSON)
│   ├── historico_incidentes.json  ← incidentes por trecho (CEMIT), usado pelo painel
│   ├── dados_praias.exemplo.json  ← exemplo de saída (o dados_praias.json gerado NÃO vai para o git)
│   ├── dicionario_dados_praias.md ← o que significa cada campo do JSON
│   └── requirements.txt
├── frontend/              ← painel em React + TypeScript (Vite)
│   └── src/
│       ├── pages/         ← telas (Home, ...)
│       ├── components/    ← cada componente numa pasta: .tsx + .module.css
│       ├── hooks/         ← leitura da placa, botões, relógio, inatividade
│       ├── services/      ← API da placa, trechos, formatos, lua, histórico
│       └── styles/        ← cores (tokens.css) e estilos globais
└── data/                  ← gerado pelo build do frontend (NÃO vai para o git)
```

Também fazem parte do projeto:

- [Tutorial: como usar o totem](Tutorial%20como%20usar%20o%20totem%20Mar%C3%A9%20Segura.pdf)
- [Esquema elétrico](Esquema%20eletrico%20-%20Mare%20Segura.pdf)
- [Fotos do totem](Mar%C3%A9%20Segura/)

## Primeira vez

1. **Wi-Fi:** copie `secrets.example.h` para `secrets.h` e preencha com a sua rede (2.4 GHz, com internet).
2. **Biblioteca da placa:** no Arduino IDE, abra o **Library Manager** (`Ctrl+Shift+I`), procure **ArduinoJson** (de Benoit Blanchon) e clique em **Install**.
   **Memória da placa:** em **Tools > Partition Scheme**, escolha **No OTA (2MB APP/2MB SPIFFS)**. É a mesma divisão do `partitions.csv` do projeto; sem isso o IDE limita o programa a 1,25 MB.
3. **Node.js:** instale o [Node.js](https://nodejs.org) (versão LTS).
4. **Dependências do frontend:**
   ```powershell
   cd frontend
   npm install
   ```

## Desenvolvendo o painel (sem gravar na placa)

```powershell
cd frontend
npm run dev
```

Abra o endereço que aparecer (ex.: `http://localhost:5173`). A página recarrega sozinha a cada arquivo salvo.
As chamadas para `/api` são repassadas para a placa em `http://esp32.local`, então ela precisa estar ligada e no mesmo Wi-Fi para os dados reais aparecerem.

Se o `esp32.local` não funcionar na sua rede, use o IP que aparece no Serial Monitor:

```powershell
$env:ESP32_URL="http://172.26.64.90"; npm run dev
```

## Navegação no totem

O **mapa da orla**, no rodapé, mostra os trechos de norte a sul, cada um na cor do seu risco (lidos de `coleta-dados/regiao.json`; o nome curto de cada trecho é o campo `apelido`).

| Botão da placa | No PC (teclado) | O que faz |
| --- | --- | --- |
| ESQUERDA / DIREITA | ← / → | Move o destaque no mapa da orla |
| SELECT | Enter | Abre na tela o trecho destacado |
| HOME | Home ou Esc | Volta para o trecho do totem |
| — | — | Depois de 20 s sem uso, a tela volta sozinha para o trecho do totem |

Também dá para tocar ou clicar direto num trecho do mapa.

**Tela:** o layout se ajusta sozinho ao tamanho e à orientação do monitor (deitado: risco ao lado das condições; em pé: tudo empilhado). Usa só fontes do sistema e desenhos em SVG; as únicas imagens são o logo e o ícone da aba (menos de 8 KB juntos), para ficar leve na ESP32.

- **Trecho do totem:** o campo `trecho_do_totem` do `coleta-dados/regiao.json`. É o trecho que a tela mostra ao ligar e o que comanda as lâmpadas. O tempo de volta ao trecho do totem está em `frontend/src/config.ts` (`VOLTAR_AO_INICIO_APOS_MS`).
- **Como os botões chegam na tela:** a placa abre um canal de eventos na **porta 81** (`/eventos`); a tela recebe cada botão na hora. Não precisa instalar nenhuma biblioteca no Arduino IDE.
- **Risco dos trechos:** calculado pela placa para todos os trechos (veja **Como o risco é calculado**).

## Como o risco é calculado

A placa soma pontos de cada regra e o total define o nível. A fórmula está em `risco.h`, com todos os números no topo do arquivo. As ondas aparecem na tela, mas não entram na conta.

| Regra | Como funciona | Pontos |
| --- | --- | --- |
| **Maré** | Altura agora, na régua da tábua da Marinha. Abaixo de 0,8 m = baixa; de 0,8 a 1,3 m = média; acima de 1,3 m = alta | 0 / 4 / 7 |
| **Mar aberto** | Trecho **sem** arrecifes (`"arrecifes": false` no `regiao.json`) soma pontos, em qualquer maré: não tem a barreira natural. Trecho com arrecifes soma 0 | 4 ou 0 |
| **Chuva** | Garoa, chuva, pancadas ou trovoada agora (código de tempo do Open-Meteo) | 2 ou 0 |
| **Lua** | Lua nova ou cheia (4 fases, como no registro do CEMIT: cerca de 3,7 dias para cada lado) | 1 ou 0 |
| **Horário** | Fora do horário de sol (antes das 6:00 ou depois das 16:30, hora local) | 1 ou 0 |

| Total de pontos | Risco |
| --- | --- |
| menos de 4 | BAIXO |
| de 4 a 6 | MODERADO |
| 7 ou mais | ALTO |

**BAIXO não quer dizer mar seguro.** Se faltar algum dado (a placa ainda sem hora certa, sem maré, ou o tempo com mais de 45 min sem atualizar), o risco nunca fica abaixo de MODERADO e a tela avisa. Sem o dado do tempo, a conta assume que está chovendo (+2), para o risco nunca baixar só porque a internet caiu.

O risco de cada trecho depende do que é *do trecho* (só ter ou não arrecifes) e do que é *do momento* (maré, chuva, lua e horário, iguais para todos). As lâmpadas seguem o trecho do totem; o mapa da orla mostra os 8.

Para testar as lâmpadas, no Monitor Serial:

| Comando | O que faz |
| --- | --- |
| `BAIXO`, `MODERADO`, `ALTO` | Força o risco por 10 min (a tela mostra "MODO DE TESTE") |
| `AUTO` | Volta ao risco calculado |
| `RISCO` | Mostra quanto cada regra somou no trecho do totem |
| `PAINEL` | Mostra o JSON que a tela recebe |

## A placa funciona sozinha

Depois de gravada, a placa só precisa de energia e de um Wi-Fi com internet. Ela não depende do notebook:

| O quê | De onde | De quanto em quanto tempo |
| --- | --- | --- |
| Hora certa | Internet (NTP) | Sozinha, ao ligar |
| Tempo, vento, UV e ondas | Open-Meteo | A cada 15 min (1 min se falhar) |
| Maré | Tábua da Marinha gravada na placa (`/placa/mare.txt`); sem tábua para a data, Open-Meteo ajustado | Calculada na hora |
| Lua | Calculada a partir da hora, pela tela (desenho) e pela placa (risco) | Na hora |
| Risco dos 8 trechos | Calculado pela placa (`risco.h`) | A cada 10 s no trecho do totem |
| Histórico de incidentes | `coleta-dados/historico_incidentes.json`, que vai junto no site | Quando alguém roda a coleta e grava de novo |

A tela lê tudo da placa:

- `GET /api/status`: risco do trecho do totem (e se está incompleto ou em modo de teste) e hora (a cada segundo).
- `GET /api/painel`: tempo, ondas, maré e o risco de todos os trechos (a cada minuto).

Para conferir sem abrir a tela, digite `PAINEL` no Serial Monitor: aparece o mesmo JSON que a tela recebe. A cada atualização, a placa também escreve um resumo (`Tempo: ...`, `Ondas: ...`, `Mare: ...`).

O painel mostra embaixo dos quadros a hora da última atualização e os créditos exigidos pelas fontes (Open-Meteo, CC BY 4.0, e Marinha do Brasil).

Onde buscar o tempo, as ondas e a maré vem do `coleta-dados/regiao.json`: o `npm run build` gera `data/placa/config.json` e `data/placa/mare.txt` a partir dele. Mudou o `regiao.json` ou uma tábua? `npm run build` + Upload LittleFS.

### Quando algo dá errado

A placa foi feita para ficar dias ligada sem ninguém mexer.

**Conexão segura:** a placa confere o certificado do Open-Meteo com a lista de autoridades que já vem nela. Se alguém na rede se passar pelo site, ela recusa a resposta: os dados param de atualizar e a tela avisa, em vez de mostrar um mar mais calmo do que o real.

| Situação | O que acontece |
| --- | --- |
| Liga sem Wi-Fi (ou com nome/senha errados) | Espera 20 s e segue: as lâmpadas funcionam e ela continua tentando conectar sozinha. Os botões só mudam a tela quando há rede, porque chegam por ela |
| O Wi-Fi cai | Tenta reconectar a cada 30 s; depois de 10 min sem rede, reinicia |
| O programa trava | O watchdog reinicia a placa em 30 s |
| A busca de tempo e ondas para | Reinicia depois de 25 min |
| Os dados ficam velhos (mais de 45 min sem atualizar) | A tela apaga os quadros e avisa: "Sem atualização desde ..." |
| A tela perde a conexão com a placa | O risco vira "SEM CONEXÃO" e os quadros ficam apagados com aviso |

Ao ligar, o Monitor Serial mostra **por que** a placa reiniciou (energia, botão, watchdog, queda de tensão...). A cada atualização ele também mostra a memória livre: se ela cair sempre, algo está gastando memória sem devolver.

**Quem mostra a tela:** a ESP32 não tem saída de vídeo. Um aparelho com navegador (tablet, TV, Raspberry Pi...) na mesma rede abre o endereço da placa.

## Coletando os dados das praias

O script em `coleta-dados/` consulta o Open-Meteo (tempo e ondas), a tábua de marés da Marinha e a camada pública de incidentes do CEMIT, e gera `coleta-dados/dados_praias.json` com um registro para cada um dos 8 locais de referência de Boa Viagem e Piedade.

Precisa do [Python 3](https://www.python.org) e de internet:

```powershell
cd coleta-dados
pip install -r requirements.txt
python coleta_dados_praias.py
```

Para levar o totem para outra praia, edite `coleta-dados/regiao.json` (pontos de coleta e lista de trechos); o script não muda.

Os dados do Open-Meteo são livres para uso não comercial, mas a licença (CC BY 4.0) exige crédito: o texto do campo `atribuicao` do JSON (que também credita a Marinha pela maré). O painel já mostra esses créditos.

A coleta também atualiza o `historico_incidentes.json`, que o painel usa. Se ele mudar, faça commit dele e grave o site de novo na placa (`npm run build` + Upload LittleFS).

### Tábua de marés (uma vez por ano)

A maré vem da tábua oficial da Marinha, já convertida em `coleta-dados/tabuas/`. Ela vale só para o ano dela; o script avisa quando falta menos de um mês para acabar. Para gerar a do ano seguinte:

1. Baixe o PDF do porto (Porto do Recife) no site do Centro de Hidrografia da Marinha ([marinha.mil.br/chm](https://www.marinha.mil.br/chm), seção Tábuas das Marés). O site não aceita download automático.
2. Converta (o PDF não precisa ir para o git):
   ```powershell
   cd coleta-dados
   python tabua_mare.py "C:\caminho\do\arquivo.pdf"
   ```
3. Acrescente o arquivo gerado em `tabuas` no `regiao.json`, por exemplo `"tabuas/porto-do-recife-2027.json"`.

Sem tábua para a data, o script usa a maré do Open-Meteo com o ajuste de `ajuste_open_meteo` (`regiao.json`), medido comparando os dois: o modelo marca 1,13 m a menos e adianta a maré em ~37 min.

O `dados_praias.json` gerado fica só no seu computador (está no `.gitignore`), para não dar conflito quando várias pessoas rodam o script. Para ver o formato sem rodar nada, abra o `dados_praias.exemplo.json`.

O significado de cada campo do JSON está em `coleta-dados/dicionario_dados_praias.md`.
A placa não usa o `dados_praias.json`: ela busca os mesmos dados sozinha (veja **A placa funciona sozinha**). O script serve para conferir os dados e atualizar o histórico e as tábuas.

## Gravando na placa

1. **Gerar o site:**
   ```powershell
   cd frontend
   npm run build
   ```
   Isso cria a pasta `data/` na raiz do projeto, com os arquivos já comprimidos (`.gz`).
2. **Código da placa:** abra `cesar-maresegura.ino` no Arduino IDE e clique em **Upload**.
3. **Site:** feche o Serial Monitor, aperte `Ctrl+Shift+P` → **Upload LittleFS to Pico/ESP8266/ESP32**.
4. Acesse `http://esp32.local` ou o IP que aparece no Serial Monitor (ex.: `http://172.26.64.90`).
   O `.local` depende de mDNS, que algumas redes (como a da faculdade) bloqueiam. Se não abrir, use o IP.

| Mudou...             | Faça                                  |
| -------------------- | ------------------------------------- |
| `cesar-maresegura.ino`, `condicoes.h`, `mare.h`, `risco.h` ou `vigia.h` | Upload |
| algo em `frontend/`, o `regiao.json`, uma tábua ou o `historico_incidentes.json` | `npm run build` + Upload LittleFS |
| os dois (ou o `partitions.csv`) | os três passos |
