// Maré Segura - vigia da placa
// ---------------------------------------------------------------
// Para o totem funcionar sozinho por dias:
//   - Wi-Fi: não fica preso em "Conectando..." para sempre. Sem rede,
//     botões e lâmpadas seguem funcionando e a placa tenta de novo sozinha.
//     Se ficar 10 min sem Wi-Fi, reinicia (às vezes é o que destrava o rádio).
//   - Watchdog: se o loop() travar por 30 s, a placa reinicia sozinha.
//   - Se a busca das condições (condicoes.h) parar de rodar, reinicia.
//   - Ao ligar, mostra no Monitor Serial por que a placa reiniciou.
#pragma once

#include <Arduino.h>
#include <WiFi.h>
#include <ESPmDNS.h>
#include <esp_task_wdt.h>
#include "condicoes.h"

const unsigned long ESPERA_WIFI_AO_LIGAR_MS   = 20UL * 1000;       // depois disso, segue sem rede
const unsigned long TENTAR_WIFI_A_CADA_MS     = 30UL * 1000;
const unsigned long REINICIAR_SEM_WIFI_MS     = 10UL * 60 * 1000;
const unsigned long REINICIAR_BUSCA_PARADA_MS = 25UL * 60 * 1000;  // a busca roda a cada 15 min
const uint32_t WATCHDOG_MS = 30000;

bool wifiConectado = false;
bool mdnsIniciado = false;
unsigned long semWifiDesde = 0;
unsigned long ultimaTentativaWifi = 0;

// ---------------------------------------------------------------
// Por que a placa reiniciou (aparece no Monitor Serial ao ligar)
// ---------------------------------------------------------------
const char* motivoReinicio() {
  switch (esp_reset_reason()) {
    case ESP_RST_POWERON:  return "ligou na energia";
    case ESP_RST_EXT:      return "botao EN/RST";
    case ESP_RST_SW:       return "reiniciada pelo programa (vigia)";
    case ESP_RST_PANIC:    return "erro no programa";
    case ESP_RST_INT_WDT:
    case ESP_RST_TASK_WDT:
    case ESP_RST_WDT:      return "watchdog: o programa travou";
    case ESP_RST_BROWNOUT: return "queda de tensao: confira a fonte de 5 V";
    default:               return "outro motivo";
  }
}

void reiniciar(const char* porque) {
  Serial.printf("Reiniciando a placa: %s\n", porque);
  Serial.flush();
  delay(100);
  ESP.restart();
}

// ---------------------------------------------------------------
// Watchdog do loop()
// ---------------------------------------------------------------
void iniciarWatchdog() {
  esp_task_wdt_config_t config = {
    .timeout_ms = WATCHDOG_MS,
    .idle_core_mask = 0,
    .trigger_panic = true,
  };
  // O Arduino já liga o watchdog; aqui só mudamos o tempo e incluímos o loop().
  if (esp_task_wdt_reconfigure(&config) != ESP_OK) {
    esp_task_wdt_init(&config);
  }
  esp_task_wdt_add(NULL);
}

void alimentarWatchdog() {
  esp_task_wdt_reset();
}

// ---------------------------------------------------------------
// Wi-Fi
// ---------------------------------------------------------------
void conectarWifi(const char* ssid, const char* senha) {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(ssid, senha);

  Serial.print("Conectando ao Wi-Fi");
  unsigned long inicio = millis();
  while (!WiFi.isConnected() && millis() - inicio < ESPERA_WIFI_AO_LIGAR_MS) {
    delay(500);
    Serial.print(".");
    alimentarWatchdog();
  }
  Serial.println();
  if (!WiFi.isConnected()) {
    Serial.println("Sem Wi-Fi por enquanto. Botoes e lampadas seguem funcionando; "
                   "a placa continua tentando sozinha (confira nome e senha no secrets.h).");
  }
  semWifiDesde = millis();
}

// Chamada a cada volta do loop(): avisa quando conecta ou cai e tenta de novo.
void vigiarWifi() {
  bool conectado = WiFi.isConnected();

  if (conectado && !wifiConectado) {
    Serial.println("Wi-Fi conectado! Acesse: http://" + WiFi.localIP().toString());
    if (!mdnsIniciado && MDNS.begin("esp32")) {
      mdnsIniciado = true;
      Serial.println("Ou acesse: http://esp32.local");
    }
  } else if (!conectado && wifiConectado) {
    Serial.println("Wi-Fi caiu. Tentando reconectar...");
    semWifiDesde = millis();
  }
  wifiConectado = conectado;
  if (conectado) return;

  if (millis() - ultimaTentativaWifi > TENTAR_WIFI_A_CADA_MS) {
    ultimaTentativaWifi = millis();
    WiFi.reconnect();
  }
  if (millis() - semWifiDesde > REINICIAR_SEM_WIFI_MS) {
    reiniciar("10 minutos sem Wi-Fi");
  }
}

// ---------------------------------------------------------------
// Busca das condições (tarefa do condicoes.h)
// ---------------------------------------------------------------
void vigiarBuscaCondicoes() {
  if (trava == nullptr) return;  // a busca ainda não começou (ex.: LittleFS falhou)
  if (millis() - ultimaVoltaCondicoes > REINICIAR_BUSCA_PARADA_MS) {
    reiniciar("a busca de tempo e ondas parou de rodar");
  }
}
