"""Converte a tábua de marés da Marinha (PDF da DHN) em JSON para a coleta.

A Marinha publica, para cada porto, um PDF com todas as marés altas e baixas
do ano. Baixe o do porto da região no site do Centro de Hidrografia da Marinha
(https://www.marinha.mil.br/chm, seção Tábuas das Marés;
o site não aceita download automático) e rode:

    python tabua_mare.py "caminho/do/arquivo.pdf"

O JSON vai para tabuas/<porto>-<ano>.json. Depois coloque esse caminho em
"tabuas" no regiao.json. A tábua vale só para o ano dela: repita todo fim de ano.
"""

import argparse
import json
import re
import unicodedata
from datetime import datetime
from pathlib import Path

from pypdf import PdfReader

PASTA = Path(__file__).resolve().parent
MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho",
         "agosto", "setembro", "outubro", "novembro", "dezembro"]
FONTE = "Marinha do Brasil (DHN) - Tábuas das Marés"


def _sem_acento(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto)
                   if unicodedata.category(c) != "Mn").lower()


def _slug(texto):
    return re.sub(r"[^a-z0-9]+", "-", _sem_acento(texto)).strip("-")


def ler_tabua(caminho_pdf):
    """Lê o cabeçalho e todos os eventos (hora, altura) de um PDF de tábua."""
    linhas = []
    for pagina in PdfReader(caminho_pdf).pages:
        linhas += [l.strip() for l in pagina.extract_text().splitlines() if l.strip()]

    titulo = next(l for l in linhas if re.search(r" - \d{4}$", l))
    porto, ano = re.fullmatch(r"(.+?) - (\d{4})", titulo).groups()
    ano = int(ano)
    nivel_medio = float(re.search(r"dio\s+(\d+\.\d+)\s*m", "\n".join(linhas)).group(1))
    fuso = re.search(r"Fuso UTC\s*([+-]\d{2})\.(\d)", "\n".join(linhas))
    carta = re.search(r"Carta\s+(\d+)", "\n".join(linhas))

    eventos = []
    mes = dia = None
    for linha in linhas:
        nome = _sem_acento(linha)
        if nome in MESES:
            mes, dia = MESES.index(nome) + 1, None
        elif re.fullmatch(r"\d{2}", linha) and mes:
            dia = int(linha)
        elif (m := re.fullmatch(r"(\d{2})(\d{2})\s+(-?\d+\.\d+)", linha)) and mes and dia:
            hora = datetime(ano, mes, dia, int(m[1]), int(m[2]))
            eventos.append((hora, float(m[3])))
    eventos.sort()
    _conferir(eventos, ano)

    nome_porto = porto.split("(")[0].strip().title().replace(" Do ", " do ").replace(" De ", " de ")
    return {
        "porto": nome_porto,
        "ano": ano,
        "fonte": FONTE,
        "carta_nautica": carta.group(1) if carta else None,
        "fuso_utc": f"{fuso.group(1)}:{int(fuso.group(2)) * 6:02d}" if fuso else None,
        "nivel_medio_m": nivel_medio,
        "referencia": "zero da tábua (nível de redução da carta náutica)",
        "eventos": [[h.strftime("%Y-%m-%dT%H:%M"), a] for h, a in eventos],
    }


def _conferir(eventos, ano):
    """Para com erro se a leitura do PDF parecer incompleta ou fora de ordem."""
    if len(eventos) < 1300:
        raise ValueError(f"Só {len(eventos)} marés lidas; esperado ~1400 por ano.")
    meses = {h.month for h, _ in eventos}
    if meses != set(range(1, 13)) or {h.year for h, _ in eventos} != {ano}:
        raise ValueError(f"Meses lidos: {sorted(meses)}; esperado o ano {ano} inteiro.")
    for (h1, a1), (h2, a2), (h3, a3) in zip(eventos, eventos[1:], eventos[2:]):
        if (a2 - a1) * (a3 - a2) >= 0:
            raise ValueError(f"Altas e baixas não se alternam perto de {h2:%d/%m %H:%M}.")
        if not 3 * 3600 < (h3 - h2).total_seconds() < 9 * 3600:
            raise ValueError(f"Intervalo estranho entre marés em {h2:%d/%m %H:%M}.")


def _gravar(tabua, destino):
    """Um evento por linha: arquivo pequeno e fácil de conferir no diff."""
    cabecalho = {k: v for k, v in tabua.items() if k != "eventos"}
    corpo = json.dumps(cabecalho, ensure_ascii=False, indent=2)[:-2]
    eventos = ",\n    ".join(json.dumps(e) for e in tabua["eventos"])
    destino.write_text(f'{corpo},\n  "eventos": [\n    {eventos}\n  ]\n}}\n', encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pdf", help="PDF da tábua baixado do site da Marinha")
    parser.add_argument("--saida", help="arquivo JSON (padrão: tabuas/<porto>-<ano>.json)")
    args = parser.parse_args()

    tabua = ler_tabua(args.pdf)
    destino = Path(args.saida) if args.saida else (
        PASTA / "tabuas" / f"{_slug(tabua['porto'])}-{tabua['ano']}.json")
    destino.parent.mkdir(parents=True, exist_ok=True)
    _gravar(tabua, destino)
    print(f"{tabua['porto']} {tabua['ano']}: {len(tabua['eventos'])} marés, "
          f"nível médio {tabua['nivel_medio_m']} m -> {destino.relative_to(PASTA) if destino.is_relative_to(PASTA) else destino}")
