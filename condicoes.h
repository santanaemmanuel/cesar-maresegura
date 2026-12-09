// Maré Segura - condições do tempo e do mar
// ---------------------------------------------------------------
// A placa busca sozinha, sem o notebook:
//   - hora certa pela internet (NTP)
//   - tempo, vento e UV (Open-Meteo Forecast) e ondas (Open-Meteo Marine)
//     a cada 15 minutos, numa tarefa separada para não travar os botões
//   - maré pela tábua da Marinha (mare.h), com o Open-Meteo de reserva
// e entrega tudo para a tela em GET /api/painel.
//
// Onde buscar vem de /placa/config.json e a tábua de /placa/mare.txt,
// gerados pelo "npm run build" a partir do coleta-dados/regiao.json.
//
// Precisa da biblioteca ArduinoJson (Library Manager do Arduino IDE).
#pragma once

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <ArduinoJson.h>
#include <time.h>
#include "mare.h"
#include "risco.h"

const unsigned long ATUALIZAR_A_CADA_MS = 15UL * 60 * 1000;  // dados novos do Open-Meteo
const unsigned long TENTAR_DE_NOVO_MS   = 60UL * 1000;       // depois de uma falha

// ---------------------------------------------------------------
// Configuração (pontos de coleta do regiao.json)
// ---------------------------------------------------------------
struct Ponto {
  float latitude = 0;
  float longitude = 0;
};

const int MAX_TRECHOS = 16;

struct ConfigPlaca {
  bool ok = false;
  Ponto meteorologia, onda, mare;
  float ajusteMareM = 0;   // Open-Meteo -> referência da tábua
  int atrasoMareMin = 0;
  int fusoMin = 0;         // fuso do local, em minutos (Recife: -180)
  int numTrechos = 0;
  bool arrecifes[MAX_TRECHOS] = {};  // por trecho, na ordem do regiao.json
  int indiceTotem = 0;     // trecho onde este totem está (as lâmpadas seguem ele)
};

// ---------------------------------------------------------------
// Últimos dados recebidos (atualizado = 0: ainda não chegou nada)
// ---------------------------------------------------------------
struct Clima {
  time_t atualizado = 0;
  float temperatura = 0, sensacao = 0, umidade = 0;
  float chuvaAgora = 0, chuva24h = 0;
  float vento = 0, rajada = 0, uv = 0;
  int ventoDirecao = 0, codigoTempo = 0;
  bool dia = true;
};

struct Ondas {
  time_t atualizado = 0;
  float altura = 0, periodo = 0;
  int direcao = 0;
};

// Maré do Open-Meteo, hora a hora: só é usada quando a tábua não cobre a data.
const int HORAS_SERIE_MARE = 30;
struct SerieMare {
  time_t atualizado = 0;
  int n = 0;
  time_t horas[HORAS_SERIE_MARE];
  float alturas[HORAS_SERIE_MARE];
};

ConfigPlaca config;
TabuaMare tabua;
Clima clima;
Ondas ondas;
SerieMare serieMare;

// A tarefa que busca os dados e o servidor web rodam ao mesmo tempo:
// a trava garante que a tela nunca leia um dado pela metade.
SemaphoreHandle_t trava = nullptr;

// ---------------------------------------------------------------
// Hora certa (NTP). Tudo na placa é em UTC; a tela mostra no horário local.
// ---------------------------------------------------------------
void iniciarRelogio() {
  configTime(0, 0, "pool.ntp.org", "a.st1.ntp.br", "time.google.com");
}

bool horaCerta() {
  return time(nullptr) > 1700000000;  // antes de sincronizar, o relógio começa em 1970
}

// ---------------------------------------------------------------
// Arquivos da placa (LittleFS)
// ---------------------------------------------------------------
Ponto lerPonto(JsonVariantConst v) {
  Ponto p;
  p.latitude = v["latitude"] | 0.0f;
  p.longitude = v["longitude"] | 0.0f;
  return p;
}

void carregarConfig() {
  File f = LittleFS.open("/placa/config.json", "r");
  if (!f) {
    Serial.println("Falta /placa/config.json: rode o npm run build e o Upload LittleFS.");
    return;
  }
  JsonDocument doc;
  DeserializationError erro = deserializeJson(doc, f);
  f.close();
  if (erro) {
    Serial.printf("config.json invalido: %s\n", erro.c_str());
    return;
  }
  config.meteorologia = lerPonto(doc["meteorologia"]);
  config.onda = lerPonto(doc["onda"]);
  config.mare = lerPonto(doc["mare"]);
  config.ajusteMareM = doc["mare"]["ajuste_m"] | 0.0f;
  config.atrasoMareMin = doc["mare"]["atraso_min"] | 0;
  config.fusoMin = doc["fuso_utc_min"] | 0;
  for (JsonVariantConst a : doc["arrecifes"].as<JsonArrayConst>()) {
    if (config.numTrechos < MAX_TRECHOS) config.arrecifes[config.numTrechos++] = (a | 0) == 1;
  }
  config.indiceTotem = doc["trecho_do_totem"] | 0;
  if (config.indiceTotem >= config.numTrechos) config.indiceTotem = 0;
  config.ok = true;
}

void carregarTabua() {
  File f = LittleFS.open("/placa/mare.txt", "r");
  if (!f) {
    Serial.println("Sem tabua de mares (/placa/mare.txt): a mare vira do Open-Meteo.");
    return;
  }
  char linha[40];
  while (f.available()) {
    size_t n = f.readBytesUntil('\n', linha, sizeof(linha) - 1);
    linha[n] = '\0';
    if (n > 0) tabua.lerLinha(linha);
  }
  f.close();
  Serial.printf("Tabua de mares: %u mares carregadas\n", (unsigned)tabua.tamanho());
}

// ---------------------------------------------------------------
// Open-Meteo
// ---------------------------------------------------------------
String coordenadas(const Ponto& p) {
  return "latitude=" + String(p.latitude, 4) + "&longitude=" + String(p.longitude, 4);
}

bool baixarJson(const String& url, JsonDocument& doc) {
  WiFiClientSecure cliente;
  // Confere o certificado do site com a lista de autoridades que já vem na
  // placa (a mesma do Firefox). Se alguém na rede se passar pelo Open-Meteo,
  // a placa recusa a resposta: os dados param de atualizar e a tela avisa,
  // em vez de mostrar um mar mais calmo do que o real.
  cliente.useBuiltinCACertBundle();
  HTTPClient http;
  http.setConnectTimeout(10000);
  http.setTimeout(10000);
  if (!http.begin(cliente, url)) return false;

  bool ok = false;
  int codigo = http.GET();
  if (codigo == HTTP_CODE_OK) {
    DeserializationError erro = deserializeJson(doc, http.getString());
    ok = !erro;
    if (erro) Serial.printf("Open-Meteo: JSON invalido (%s)\n", erro.c_str());
  } else {
    Serial.printf("Open-Meteo: erro %d (%s)\n", codigo, http.errorToString(codigo).c_str());
    char erroTls[100];
    if (cliente.lastError(erroTls, sizeof(erroTls)) != 0) {
      // Ex.: certificado recusado. Aparece aqui para facilitar o diagnóstico.
      Serial.printf("  conexao segura: %s\n", erroTls);
    }
  }
  http.end();
  return ok;
}

time_t agoraOu(time_t reserva) {
  return horaCerta() ? time(nullptr) : reserva;
}

bool buscarTempo() {
  String url = "https://api.open-meteo.com/v1/forecast?" + coordenadas(config.meteorologia) +
               "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,"
               "weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index"
               "&hourly=precipitation&past_hours=24&forecast_hours=0&timeformat=unixtime";
  JsonDocument doc;
  if (!baixarJson(url, doc)) return false;
  JsonObjectConst c = doc["current"];
  if (c.isNull()) return false;

  Clima novo;
  novo.atualizado = agoraOu(c["time"] | (time_t)0);
  novo.temperatura = c["temperature_2m"] | 0.0f;
  novo.sensacao = c["apparent_temperature"] | 0.0f;
  novo.umidade = c["relative_humidity_2m"] | 0.0f;
  novo.chuvaAgora = c["precipitation"] | 0.0f;
  novo.codigoTempo = c["weather_code"] | 0;
  novo.dia = (c["is_day"] | 1) == 1;
  novo.vento = c["wind_speed_10m"] | 0.0f;
  novo.ventoDirecao = c["wind_direction_10m"] | 0;
  novo.rajada = c["wind_gusts_10m"] | 0.0f;
  novo.uv = c["uv_index"] | 0.0f;
  JsonArrayConst chuvaPorHora = doc["hourly"]["precipitation"];
  for (JsonVariantConst mm : chuvaPorHora) {
    novo.chuva24h += mm | 0.0f;
  }

  xSemaphoreTake(trava, portMAX_DELAY);
  clima = novo;
  xSemaphoreGive(trava);
  return true;
}

// Ondas (ponto de mar aberto) e maré hora a hora (ponto do porto) numa requisição só.
bool buscarMar() {
  String url = "https://marine-api.open-meteo.com/v1/marine?latitude=" +
               String(config.onda.latitude, 4) + "," + String(config.mare.latitude, 4) +
               "&longitude=" + String(config.onda.longitude, 4) + "," + String(config.mare.longitude, 4) +
               "&current=wave_height,wave_direction,wave_period"
               "&hourly=sea_level_height_msl&past_hours=2&forecast_hours=26&timeformat=unixtime";
  JsonDocument doc;
  if (!baixarJson(url, doc)) return false;

  JsonObjectConst c = doc[0]["current"];
  bool temOndas = c["wave_height"].is<float>();
  Ondas novasOndas;
  if (temOndas) {
    novasOndas.atualizado = agoraOu(c["time"] | (time_t)0);
    novasOndas.altura = c["wave_height"] | 0.0f;
    novasOndas.direcao = c["wave_direction"] | 0;
    novasOndas.periodo = c["wave_period"] | 0.0f;
  }

  SerieMare novaSerie;
  JsonArrayConst horas = doc[1]["hourly"]["time"];
  JsonArrayConst alturas = doc[1]["hourly"]["sea_level_height_msl"];
  for (size_t i = 0; i < horas.size() && novaSerie.n < HORAS_SERIE_MARE; i++) {
    if (!alturas[i].is<float>()) continue;
    novaSerie.horas[novaSerie.n] = horas[i] | (time_t)0;
    novaSerie.alturas[novaSerie.n] = alturas[i] | 0.0f;
    novaSerie.n++;
  }
  novaSerie.atualizado = novaSerie.n ? agoraOu(1) : 0;

  xSemaphoreTake(trava, portMAX_DELAY);
  if (temOndas) ondas = novasOndas;
  if (novaSerie.n) serieMare = novaSerie;
  xSemaphoreGive(trava);
  return temOndas;
}

// ---------------------------------------------------------------
// Maré agora: tábua; se ela não cobre a data, Open-Meteo ajustado.
// ---------------------------------------------------------------
SituacaoMare mareAgora(bool& daTabua) {
  time_t agora = time(nullptr);
  SituacaoMare s = tabua.em(agora);
  daTabua = s.ok;
  if (s.ok) return s;

  xSemaphoreTake(trava, portMAX_DELAY);
  SerieMare serie = serieMare;
  xSemaphoreGive(trava);
  return mareDoOpenMeteo(serie.horas, serie.alturas, serie.n, agora,
                         config.ajusteMareM, config.atrasoMareMin);
}

// ---------------------------------------------------------------
// Risco de cada trecho (a fórmula está em risco.h)
// ---------------------------------------------------------------
const long DADOS_VELHOS_APOS_S = 45 * 60;  // igual ao aviso da tela

// Tempo e ondas com mais de 45 min contam como "sem dados".
ResultadoRisco calcularRiscoDoTrecho(int trecho) {
  EntradaRisco e;
  e.temHora = horaCerta();
  e.agora = time(nullptr);
  e.fusoMin = config.fusoMin;
  e.arrecifes = trecho >= 0 && trecho < config.numTrechos && config.arrecifes[trecho];

  if (e.temHora) {
    bool daTabua;
    SituacaoMare m = mareAgora(daTabua);
    e.temMare = m.ok;
    e.mareM = m.altura;

    xSemaphoreTake(trava, portMAX_DELAY);
    Clima c = clima;
    Ondas o = ondas;
    xSemaphoreGive(trava);
    e.temOndas = o.atualizado && e.agora - o.atualizado < DADOS_VELHOS_APOS_S;
    e.ondasM = o.altura;
    e.temTempo = c.atualizado && e.agora - c.atualizado < DADOS_VELHOS_APOS_S;
    e.codigoTempo = c.codigoTempo;
  }
  return calcularRisco(e);
}

// ---------------------------------------------------------------
// Resumo no Monitor Serial (para conferir sem abrir a tela)
// ---------------------------------------------------------------
void imprimirCondicoes() {
  xSemaphoreTake(trava, portMAX_DELAY);
  Clima c = clima;
  Ondas o = ondas;
  xSemaphoreGive(trava);

  if (c.atualizado) {
    Serial.printf("Tempo: %.1f C (sensacao %.1f), vento %.0f km/h (rajadas %.0f), UV %.1f, chuva 24h %.1f mm\n",
                  c.temperatura, c.sensacao, c.vento, c.rajada, c.uv, c.chuva24h);
  }
  if (o.atualizado) {
    Serial.printf("Ondas: %.1f m, periodo %.1f s\n", o.altura, o.periodo);
  }
  if (horaCerta()) {
    bool daTabua;
    SituacaoMare m = mareAgora(daTabua);
    if (m.ok) {
      Serial.printf("Mare: %.2f m, %s (%s)\n", m.altura, m.subindo ? "subindo" : "descendo",
                    daTabua ? "tabua da Marinha" : "Open-Meteo");
    }
  }
  // Se este número cair a cada atualização, algo está gastando memória sem devolver.
  Serial.printf("Memoria livre: %u KB\n", (unsigned)(ESP.getFreeHeap() / 1024));
}

// ---------------------------------------------------------------
// Tarefa que roda sozinha, separada do loop(): os botões e a tela
// continuam respondendo enquanto a placa espera o Open-Meteo.
// ---------------------------------------------------------------

// Hora (millis) da última volta da tarefa: o vigia.h reinicia a placa se ela parar.
volatile unsigned long ultimaVoltaCondicoes = 0;

void tarefaCondicoes(void*) {
  for (;;) {
    ultimaVoltaCondicoes = millis();
    unsigned long espera = TENTAR_DE_NOVO_MS;
    if (config.ok && WiFi.isConnected()) {
      bool tempoOk = buscarTempo();
      bool marOk = buscarMar();
      imprimirCondicoes();
      if (tempoOk && marOk) espera = ATUALIZAR_A_CADA_MS;
    }
    vTaskDelay(pdMS_TO_TICKS(espera));
  }
}

void iniciarCondicoes() {
  trava = xSemaphoreCreateMutex();
  carregarConfig();
  carregarTabua();
  ultimaVoltaCondicoes = millis();
  // Núcleo 0 (o loop() roda no 1); 16 KB de pilha por causa do HTTPS.
  xTaskCreatePinnedToCore(tarefaCondicoes, "condicoes", 16384, nullptr, 1, nullptr, 0);
}

// ---------------------------------------------------------------
// GET /api/painel
// ---------------------------------------------------------------
String casas(float valor, int digitos) {
  return String(valor, (unsigned int)digitos);
}

String jsonPainel() {
  xSemaphoreTake(trava, portMAX_DELAY);
  Clima c = clima;
  Ondas o = ondas;
  xSemaphoreGive(trava);

  JsonDocument doc;
  doc["agora"] = horaCerta() ? time(nullptr) : 0;

  // Risco calculado de cada trecho, na ordem do regiao.json.
  JsonArray riscos = doc["riscos"].to<JsonArray>();
  for (int i = 0; i < config.numTrechos; i++) {
    ResultadoRisco r = calcularRiscoDoTrecho(i);
    JsonObject j = riscos.add<JsonObject>();
    j["nivel"] = NOMES_RISCO[r.nivel];
    j["pontos"] = r.pontos;
    j["completo"] = r.completo;
  }

  if (c.atualizado) {
    JsonObject j = doc["clima"].to<JsonObject>();
    j["atualizado"] = c.atualizado;
    j["temperatura_c"] = serialized(casas(c.temperatura, 1));
    j["sensacao_c"] = serialized(casas(c.sensacao, 1));
    j["umidade_pct"] = serialized(casas(c.umidade, 0));
    j["codigo_tempo"] = c.codigoTempo;
    j["e_dia"] = c.dia;
    j["chuva_mm"] = serialized(casas(c.chuvaAgora, 1));
    j["chuva_24h_mm"] = serialized(casas(c.chuva24h, 1));
    j["vento_kmh"] = serialized(casas(c.vento, 1));
    j["rajada_kmh"] = serialized(casas(c.rajada, 1));
    j["vento_direcao"] = c.ventoDirecao;
    j["uv"] = serialized(casas(c.uv, 1));
  } else {
    doc["clima"] = nullptr;
  }

  if (o.atualizado) {
    JsonObject j = doc["ondas"].to<JsonObject>();
    j["atualizado"] = o.atualizado;
    j["altura_m"] = serialized(casas(o.altura, 2));
    j["periodo_s"] = serialized(casas(o.periodo, 1));
    j["direcao"] = o.direcao;
  } else {
    doc["ondas"] = nullptr;
  }

  bool daTabua = false;
  SituacaoMare m;
  if (horaCerta()) m = mareAgora(daTabua);
  if (m.ok) {
    JsonObject j = doc["mare"].to<JsonObject>();
    j["altura_m"] = serialized(casas(m.altura, 2));
    j["acima_do_nivel_medio_m"] = serialized(casas(m.acimaDaMedia, 2));
    j["tendencia"] = m.subindo ? "subindo" : "descendo";
    if (m.proximaAlta.hora) {
      j["proxima_alta"]["hora"] = m.proximaAlta.hora;
      j["proxima_alta"]["altura_m"] = serialized(casas(m.proximaAlta.altura, 2));
    }
    if (m.proximaBaixa.hora) {
      j["proxima_baixa"]["hora"] = m.proximaBaixa.hora;
      j["proxima_baixa"]["altura_m"] = serialized(casas(m.proximaBaixa.altura, 2));
    }
    j["fonte"] = daTabua ? "tabua" : "open-meteo";
    if (daTabua) j["tabua_valida_ate"] = tabua.validaAte();
  } else {
    doc["mare"] = nullptr;
  }

  String saida;
  serializeJson(doc, saida);
  return saida;
}
