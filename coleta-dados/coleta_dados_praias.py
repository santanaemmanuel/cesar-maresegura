"""Coleta de dados ambientais da orla de Boa Viagem e Piedade (Open-Meteo).

Une o weather api  e marine api em um só arquivo. Cada chamada de `atualizar_dados()` consulta as APIs e regrava
`dados_praias.json` com um registro por local do guia de trechos.

O histórico de acidentes vem da camada pública de incidentes do CEMIT (ArcGIS),
com cada incidente atribuído ao local de referência mais próximo da mesma praia.

Estratégia de coleta do clima, em apenas 2 requisições:
  - Meteorologia ....... ponto único central (Pracinha de Boa Viagem)
  - Maré ............... tábua de marés da Marinha (Porto do Recife), que já
                         vem no projeto (veja tabua_mare.py); sem tábua para a
                         data, usa o Open-Meteo no mesmo ponto
  - Ondas .............. mar aberto ao largo da orla (um ponto só: a grade do
                         modelo é maior que a orla inteira e não enxerga os arrecifes)

O que é igual para todos os locais vai no bloco "geral" do JSON; em "locais"
fica só o que muda de um trecho para outro.

Para usar o projeto em outra praia, edite regiao.json (o script não muda).
"""

import json
import math
import os
import time
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

PASTA = Path(__file__).resolve().parent
ARQUIVO_SAIDA = PASTA / "dados_praias.json"
# Histórico de incidentes por trecho: vai para o git e para o painel.
ARQUIVO_HISTORICO = PASTA / "historico_incidentes.json"

URL_TEMPO = "https://api.open-meteo.com/v1/forecast"
URL_MARINHA = "https://marine-api.open-meteo.com/v1/marine"
# Crédito exigido pela licença do Open-Meteo (CC BY 4.0): mostre junto dos dados.
ATRIBUICAO = "Dados meteorológicos e marinhos: Open-Meteo.com (CC BY 4.0)"
ATRIBUICAO_MARE = "Maré: Marinha do Brasil (DHN)"

URL_INCIDENTES = ("https://services7.arcgis.com/2hg1sXlIgVFco4nc/arcgis/rest/services/"
                  "CEMIT_Incidentes/FeatureServer/0/query")

# Região e locais vêm de regiao.json: para usar o projeto em outra praia,
# edite só aquele arquivo (pontos de coleta + lista de locais).
ARQUIVO_REGIAO = PASTA / "regiao.json"
REGIAO = json.loads(ARQUIVO_REGIAO.read_text(encoding="utf-8"))

PONTO_METEOROLOGIA = REGIAO["pontos_coleta"]["meteorologia"]
PONTO_MARE = REGIAO["pontos_coleta"]["mare"]
# Tábuas de marés da Marinha (uma por ano), geradas pelo tabua_mare.py.
TABUAS = [json.loads((PASTA / t).read_text(encoding="utf-8"))
          for t in PONTO_MARE.get("tabuas", [])]
# Um ponto só para as ondas: os trechos de uma mesma orla caem na mesma célula
# do modelo. A diferença entre eles vem das características de cada local
# (arrecifes, interdição) e do histórico de incidentes.
PONTO_ONDA = REGIAO["pontos_coleta"]["onda"]
LOCAIS = REGIAO["locais"]


def _get(url, params):
    """GET com até 5 tentativas em caso de falha de rede ou erro do servidor."""
    for tentativa in range(5):
        try:
            resposta = requests.get(url, params=params, timeout=30)
            if resposta.status_code < 500:
                resposta.raise_for_status()
                return resposta.json()
            erro = requests.HTTPError(f"HTTP {resposta.status_code}", response=resposta)
        except (requests.ConnectionError, requests.Timeout) as e:
            erro = e
        if tentativa < 4:
            time.sleep(2 ** tentativa)
    raise erro


def buscar_meteorologia():
    """Tempo atual + chuva horária (ontem e hoje) no ponto central."""
    return _get(URL_TEMPO, {
        "latitude": PONTO_METEOROLOGIA["latitude"],
        "longitude": PONTO_METEOROLOGIA["longitude"],
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
                   "precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,"
                   "uv_index,shortwave_radiation",
        "hourly": "precipitation",
        "past_days": 1,
        "forecast_days": 1,
        "timezone": "auto",
    })


def buscar_marinha():
    """Maré (Porto do Recife) e ondas (mar aberto) em uma única requisição."""
    pontos = [PONTO_MARE, PONTO_ONDA]
    dados = _get(URL_MARINHA, {
        "latitude": ",".join(str(p["latitude"]) for p in pontos),
        "longitude": ",".join(str(p["longitude"]) for p in pontos),
        "current": "wave_height,wave_direction,wave_period,sea_level_height_msl",
        "hourly": "sea_level_height_msl",
        "forecast_days": 2,
        "timezone": "auto",
    })
    return {"mare": dados[0], "onda": dados[1]}


def fase_da_lua(momento):
    """Fase da lua calculada pelo ciclo sinódico (a API não fornece esse dado)."""
    lua_nova_ref = datetime(2000, 1, 6, 18, 14, tzinfo=timezone.utc)
    ciclo = 29.530588853
    idade = ((momento - lua_nova_ref).total_seconds() / 86400) % ciclo
    nomes = ["Lua Nova", "Lua Crescente", "Quarto Crescente", "Crescente Gibosa",
             "Lua Cheia", "Minguante Gibosa", "Quarto Minguante", "Lua Minguante"]
    return {
        "fase": nomes[int(idade / ciclo * 8 + 0.5) % 8],
        "idade_dias": round(idade, 1),
        "iluminacao_pct": round((1 - math.cos(2 * math.pi * idade / ciclo)) / 2 * 100, 1),
    }


def _chuva_24h(tempo):
    """Soma a precipitação das 24 horas anteriores ao horário do dado atual."""
    agora = datetime.fromisoformat(tempo["current"]["time"])
    total = 0.0
    for hora, mm in zip(tempo["hourly"]["time"], tempo["hourly"]["precipitation"]):
        h = datetime.fromisoformat(hora)
        if mm is not None and agora - timedelta(hours=24) < h <= agora:
            total += mm
    return round(total, 2)


def _eventos_da_tabua():
    """Todas as marés altas e baixas das tábuas, em ordem: (hora, altura_m)."""
    eventos = sorted((datetime.fromisoformat(h), a)
                     for t in TABUAS for h, a in t["eventos"])
    resultado = []
    for i, (h, a) in enumerate(eventos):
        vizinhos = [eventos[j][1] for j in (i - 1, i + 1) if 0 <= j < len(eventos)]
        resultado.append((h, a, "alta" if a > max(vizinhos) else "baixa"))
    return resultado


def _resumo_mare_tabua(agora):
    """Maré pela tábua da Marinha, ou None se a tábua não cobre este momento.

    Entre uma maré alta e uma baixa a altura é estimada pela regra do cosseno,
    a mesma usada para ler a tábua à mão.
    """
    agora = agora.replace(tzinfo=None, second=0, microsecond=0)
    eventos = _eventos_da_tabua()
    for i in range(len(eventos) - 1):
        (h1, a1, _), (h2, a2, tipo2) = eventos[i], eventos[i + 1]
        if h1 <= agora < h2:
            break
    else:
        return None

    fracao = (agora - h1) / (h2 - h1)
    altura = a1 + (a2 - a1) * (1 - math.cos(math.pi * fracao)) / 2
    tabua = next(t for t in TABUAS if t["ano"] == h1.year)
    proximas = {}
    for h, a, tipo in eventos[i + 1:i + 3]:
        proximas["proxima_preamar" if tipo == "alta" else "proxima_baixa_mar"] = {
            "hora": h.strftime("%d/%m/%Y %H:%M"), "altura_m": a}
    return {
        "altura_m": round(altura, 2),
        "acima_do_nivel_medio_m": round(altura - tabua["nivel_medio_m"], 2),
        "referencia": f"zero da tábua da Marinha (nível médio: {tabua['nivel_medio_m']} m)",
        "tendencia": "subindo" if tipo2 == "alta" else "descendo",
        "proxima_preamar": proximas.get("proxima_preamar"),
        "proxima_baixa_mar": proximas.get("proxima_baixa_mar"),
        "ponto_coleta": tabua["porto"],
        "fonte": tabua["fonte"],
        "tabua_valida_ate": eventos[-1][0].strftime("%d/%m/%Y"),
    }


def _resumo_mare_open_meteo(mare):
    """Maré pelo Open-Meteo (resolução horária), para quando não há tábua.

    O Open-Meteo mede a partir do nível médio do mar (a maré baixa fica
    negativa). Com "ajuste_open_meteo" no regiao.json, os valores são levados
    para a referência da tábua do porto; sem ele ficam no nível médio.
    """
    ajuste = PONTO_MARE.get("ajuste_open_meteo") or {}
    soma = ajuste.get("altura_m", 0)
    atraso = timedelta(minutes=ajuste.get("atraso_min", 0))
    agora = datetime.fromisoformat(mare["current"]["time"])
    horas = [datetime.fromisoformat(h) for h in mare["hourly"]["time"]]
    alturas = mare["hourly"]["sea_level_height_msl"]

    proximas = {}
    tendencia = None
    for i in range(1, len(horas) - 1):
        if horas[i + 1] <= agora or None in alturas[i - 1:i + 2]:
            continue
        if tendencia is None and horas[i] > agora:
            tendencia = "subindo" if alturas[i] > alturas[i - 1] else "descendo"
        if horas[i] <= agora:
            continue
        if alturas[i - 1] < alturas[i] >= alturas[i + 1]:
            tipo = "proxima_preamar"
        elif alturas[i - 1] > alturas[i] <= alturas[i + 1]:
            tipo = "proxima_baixa_mar"
        else:
            continue
        proximas.setdefault(tipo, {"hora": (horas[i] + atraso).strftime("%d/%m/%Y %H:%M"),
                                   "altura_m": round(alturas[i] + soma, 2)})
    # O modelo adianta a maré em relação à tábua: a altura de agora é a do
    # modelo "atraso" minutos antes, interpolada entre as horas vizinhas.
    nivel_medio = mare["current"]["sea_level_height_msl"]
    momento = agora - atraso
    for h1, h2, a1, a2 in zip(horas, horas[1:], alturas, alturas[1:]):
        if h1 <= momento <= h2 and None not in (a1, a2):
            nivel_medio = round(a1 + (a2 - a1) * ((momento - h1) / (h2 - h1)), 2)
            break
    return {
        "altura_m": round(nivel_medio + soma, 2),
        "acima_do_nivel_medio_m": nivel_medio,
        "referencia": ("aproximação da tábua do porto (Open-Meteo ajustado)" if ajuste
                       else "nível médio do mar (MSL)"),
        "tendencia": tendencia,
        "proxima_preamar": proximas.get("proxima_preamar"),
        "proxima_baixa_mar": proximas.get("proxima_baixa_mar"),
        "ponto_coleta": PONTO_MARE["nome"],
        "fonte": "Open-Meteo (Marine API)",
        "tabua_valida_ate": None,
    }


def _resumo_mare(mare, agora):
    """Altura atual, tendência e próximas preamar/baixa-mar."""
    return _resumo_mare_tabua(agora) or _resumo_mare_open_meteo(mare)


def buscar_incidentes():
    """Todos os incidentes georreferenciados do CEMIT (camada pública do painel Monituba)."""
    dados = _get(URL_INCIDENTES, {"where": "1=1", "outSR": 4326, "f": "json",
                                  "outFields": "DATA,MES,ANO,PRAIA,LOCAL,LATITUDE,LONGITUDE"})
    if "error" in dados:
        raise RuntimeError(f"Serviço do CEMIT respondeu com erro: {dados['error']}")
    return [f["attributes"] for f in dados["features"]]


def _sem_acento(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto) if not unicodedata.combining(c))


def _distancia_m(lat1, lon1, lat2, lon2):
    dx = math.radians(lon2 - lon1) * math.cos(math.radians((lat1 + lat2) / 2))
    dy = math.radians(lat2 - lat1)
    return 6371000 * math.hypot(dx, dy)


# Nomes que o CEMIT abrevia e que o JSON mostra por extenso (definidos em regiao.json)
NOMES_POR_EXTENSO = REGIAO.get("nomes_cemit_por_extenso", {})


def _nome_local(texto):
    texto = (texto or "").strip()
    return NOMES_POR_EXTENSO.get(texto.lower(), texto) or None


def historico_por_local(incidentes):
    """Atribui cada incidente ao local de referência mais próximo da mesma praia."""
    def resumo(lista):
        if not lista:
            return None
        ultimo = max(lista, key=lambda i: (int(i["ANO"]), int(i["MES"][:2]), int(i["DATA"])))
        return {"data": f"{int(ultimo['DATA']):02d}/{ultimo['MES'][:2]}/{ultimo['ANO']}",
                "local": _nome_local(ultimo["LOCAL"])}

    por_local = {l["nome"]: [] for l in LOCAIS}
    por_praia = {l["praia"]: [] for l in LOCAIS}
    for inc in incidentes:
        praia = _sem_acento((inc["PRAIA"] or "").strip()).lower()
        candidatos = [l for l in LOCAIS if _sem_acento(l["praia"]).lower() == praia]
        if not candidatos or inc["LATITUDE"] is None or inc["LONGITUDE"] is None:
            continue
        perto = min(candidatos, key=lambda l: _distancia_m(
            l["latitude"], l["longitude"], inc["LATITUDE"], inc["LONGITUDE"]))
        por_local[perto["nome"]].append(inc)
        por_praia[perto["praia"]].append(inc)

    return {l["nome"]: {
        "total_incidentes": len(por_local[l["nome"]]),
        "ultimo_incidente": resumo(por_local[l["nome"]]),
        "total_incidentes_praia": len(por_praia[l["praia"]]),
        "ultimo_incidente_praia": resumo(por_praia[l["praia"]]),
    } for l in LOCAIS}


def carregar_historico():
    """Histórico vindo do CEMIT, também gravado em historico_incidentes.json.

    Esse arquivo vai para o git e para o painel (que mostra o histórico de cada
    trecho sem precisar do notebook). Se o CEMIT falhar, reaproveita o arquivo.
    """
    try:
        historico = historico_por_local(buscar_incidentes())
    except Exception as erro:  # o histórico não deve derrubar a coleta do clima
        print(f"Aviso: histórico do CEMIT indisponível ({erro}); mantendo o anterior.")
        try:
            anterior = json.loads(ARQUIVO_HISTORICO.read_text(encoding="utf-8"))
            return {l["nome"]: anterior["locais"].get(l["nome"]) for l in LOCAIS}
        except (OSError, ValueError, KeyError):
            return {l["nome"]: None for l in LOCAIS}
    # Sem data de atualização no arquivo: ele só muda no git quando o histórico muda.
    _gravar_json(ARQUIVO_HISTORICO, {
        "fonte": "CEMIT - Comitê Estadual de Monitoramento de Incidentes com Tubarões (PE)",
        "criterio": "Incidentes atribuídos ao local de referência mais próximo dentro da mesma praia.",
        "locais": historico,
    })
    return historico


def _gravar_json(caminho, conteudo):
    """Grava de forma atômica para nunca deixar um JSON pela metade."""
    temporario = Path(str(caminho) + ".tmp")
    temporario.write_text(json.dumps(conteudo, ensure_ascii=False, indent=2) + "\n",
                          encoding="utf-8")
    os.replace(temporario, caminho)


def atualizar_dados(caminho=ARQUIVO_SAIDA):
    """Puxa os dados das APIs, regrava o JSON e devolve o conteúdo gravado."""
    tempo = buscar_meteorologia()
    marinha = buscar_marinha()
    historico = carregar_historico()

    fuso = timezone(timedelta(seconds=tempo["utc_offset_seconds"]))
    agora = datetime.now(tz=fuso)
    atual = tempo["current"]
    lua = fase_da_lua(agora)
    mare = _resumo_mare(marinha["mare"], agora)
    chuva_24h = _chuva_24h(tempo)
    onda = marinha["onda"]["current"]

    # Igual para todos os locais: vai uma vez só, no bloco "geral".
    geral = {
        "temperatura": {
            "atual_c": atual["temperature_2m"],
            "sensacao_termica_c": atual["apparent_temperature"],
            "umidade_relativa_pct": atual["relative_humidity_2m"],
        },
        "incidencia_solar": {
            "indice_uv": atual["uv_index"],
            "radiacao_solar_w_m2": atual["shortwave_radiation"],
            "e_dia": bool(atual["is_day"]),
        },
        "vento": {
            "velocidade_kmh": atual["wind_speed_10m"],
            "rajada_kmh": atual["wind_gusts_10m"],
            "direcao_graus": atual["wind_direction_10m"],
        },
        "altura_mare": mare,
        "onda": {
            "altura_m": onda["wave_height"],
            "direcao_graus": onda["wave_direction"],
            "periodo_s": onda["wave_period"],
            "ponto_coleta": PONTO_ONDA["nome"],
        },
        "precipitacao": {
            "atual_mm": atual["precipitation"],
            "acumulado_24h_mm": chuva_24h,
        },
        "fase_lua": lua,
    }

    # Só o que muda de um trecho para outro.
    locais = [{
        "nome": local["nome"],
        "praia": local["praia"],
        "municipio": local["municipio"],
        "status": local["status"],
        "latitude": local["latitude"],
        "longitude": local["longitude"],
        "arrecifes": local["arrecifes"],
        "historico_acidente": historico[local["nome"]],
    } for local in LOCAIS]

    resultado = {
        "atualizado_em": agora.isoformat(timespec="seconds"),
        "data": agora.strftime("%d/%m/%Y"),
        "hora": agora.strftime("%H:%M:%S"),
        "regiao": REGIAO["nome"],
        "fuso_horario": tempo["timezone"],
        "dados_validos_em": {
            "meteorologia": atual["time"],
            "marinha": marinha["mare"]["current"]["time"],
        },
        "fonte": "Open-Meteo (Forecast API e Marine API)"
                 + (f"; maré: {mare['fonte']}" if mare["tabua_valida_ate"] else ""),
        "atribuicao": ATRIBUICAO + (f" · {ATRIBUICAO_MARE}" if mare["tabua_valida_ate"] else ""),
        "criterio_historico": "Incidentes do CEMIT atribuídos ao local de referência "
                              "mais próximo dentro da mesma praia.",
        "geral": geral,
        "locais": locais,
    }
    _gravar_json(Path(caminho), resultado)
    return resultado


if __name__ == "__main__":
    dados = atualizar_dados()
    geral = dados["geral"]
    print(f"{ARQUIVO_SAIDA.name} atualizado em {dados['atualizado_em']}")
    mare = geral["altura_mare"]
    print(f"Geral: {geral['temperatura']['atual_c']} °C, maré {mare['altura_m']} m "
          f"({mare['tendencia']}, fonte: {mare['fonte']}), onda {geral['onda']['altura_m']} m")
    if not mare["tabua_valida_ate"]:
        print("Aviso: sem tábua de marés para hoje; usando o Open-Meteo. Veja tabua_mare.py.")
    elif (datetime.strptime(mare["tabua_valida_ate"], "%d/%m/%Y") - datetime.now()).days < 30:
        print(f"Aviso: a tábua de marés acaba em {mare['tabua_valida_ate']}; "
              "baixe a do próximo ano e rode tabua_mare.py.")
    for item in dados["locais"]:
        hist = item["historico_acidente"] or {}
        total = hist.get("total_incidentes", "?")
        print(f"- {item['nome']} ({item['praia']}): "
              f"{'com arrecifes' if item['arrecifes'] else 'mar aberto'}, "
              f"{total} {'incidente' if total == 1 else 'incidentes'}")
