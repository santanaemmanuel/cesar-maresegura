// Maré Segura
// Placa: ESP32 DevKit V1 (30 pinos)
// Abra o Monitor Serial em 115200.
//
// - Servidor web: entrega o painel (pasta data) e a API da placa:
//     /api/status  risco e hora (a tela pergunta a cada segundo)
//     /api/painel  tempo, ondas e maré (condicoes.h)
// - Condições: a placa busca sozinha, sem o notebook: hora (NTP),
//   tempo e ondas (Open-Meteo, a cada 15 min) e maré (tábua da Marinha).
//   Precisa da biblioteca ArduinoJson (Library Manager).
// - Lâmpadas: mostram o risco do posto deste totem
//     MODERADO = amarela, ALTO = vermelha, BAIXO = apagadas
// - Risco: calculado pela placa para todos os trechos (risco.h). Para testar
//   as lâmpadas, digite BAIXO, MODERADO ou ALTO no Monitor Serial (10 min);
//   AUTO volta ao calculado e RISCO mostra a conta.
// - Botões: avisam a tela na hora (porta 81, /eventos) para navegar
//   pelos trechos: ESQUERDA/DIREITA, SELECT e HOME.
// - Vigia (vigia.h): sem Wi-Fi a placa segue funcionando e reconecta
//   sozinha; se travar, reinicia sozinha (watchdog).

#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <LittleFS.h>
#include "condicoes.h"
#include "vigia.h"

// As credenciais do Wi-Fi ficam em secrets.h, que NÃO vai para o git.
// Se ele não existir, copie secrets.example.h para secrets.h e preencha.
#if __has_include("secrets.h")
#include "secrets.h"
#else
#error "Falta o arquivo secrets.h: copie secrets.example.h para secrets.h e preencha com a sua rede Wi-Fi."
#endif

const char* ssid     = WIFI_SSID;
const char* password = WIFI_PASSWORD;

WebServer server(80);

// ---------------------------------------------------------------
// Pinos
// ---------------------------------------------------------------
const int PIN_ESQUERDA = 19;
const int PIN_DIREITA  = 32;
const int PIN_SELECT   = 25;
const int PIN_HOME     = 14;  // GPIO 35 não tem pull-up interno e ficava "apertado" sozinho

const int PIN_RELE_VERMELHA = 26;  // IN1 do módulo relé
const int PIN_RELE_AMARELA  = 27;  // IN2 do módulo relé

// O módulo relé de 2 canais aciona em nível BAIXO.
// Se o de vocês acionar em nível ALTO, inverta os dois.
const int RELE_LIGA    = LOW;
const int RELE_DESLIGA = HIGH;

// ---------------------------------------------------------------
// Botões (com debounce)
// ---------------------------------------------------------------
const int NUM_BOTOES = 4;
const int pinos[NUM_BOTOES] = {PIN_ESQUERDA, PIN_DIREITA, PIN_SELECT, PIN_HOME};
const char* nomes[NUM_BOTOES] = {"ESQUERDA", "DIREITA", "SELECT", "HOME"};

int estadoEstavel[NUM_BOTOES];
int ultimaLeitura[NUM_BOTOES];
unsigned long ultimaMudanca[NUM_BOTOES];
const unsigned long DEBOUNCE_MS = 30;

// ---------------------------------------------------------------
// Risco do trecho deste totem
// ---------------------------------------------------------------
// A placa calcula o risco de todos os trechos (fórmula em risco.h) e as
// lâmpadas seguem o trecho do totem. Até o primeiro cálculo fica MODERADO.
Risco risco = MODERADO;
bool riscoIncompleto = true;   // faltou algum dado: o risco é no mínimo MODERADO

// Modo de teste: BAIXO, MODERADO ou ALTO digitado no Monitor Serial forçam o
// risco por 10 min (depois volta sozinho ao calculado).
bool riscoDeTeste = false;
unsigned long testeAte = 0;
const unsigned long TESTE_DURA_MS = 10UL * 60 * 1000;

unsigned long ultimoCalculoRisco = 0;
const unsigned long CALCULAR_RISCO_A_CADA_MS = 10UL * 1000;

void aplicarRisco() {
  // Só uma lâmpada por vez. Não há lâmpada verde: no BAIXO ficam apagadas.
  digitalWrite(PIN_RELE_VERMELHA, risco == ALTO     ? RELE_LIGA : RELE_DESLIGA);
  digitalWrite(PIN_RELE_AMARELA,  risco == MODERADO ? RELE_LIGA : RELE_DESLIGA);
  Serial.print("Risco: ");
  Serial.println(NOMES_RISCO[risco]);
}

void definirRisco(Risco novo) {
  if (novo == risco) return;
  risco = novo;
  aplicarRisco();
}

// Mostra quanto cada regra somou para o trecho do totem.
void imprimirRisco(const ResultadoRisco& r) {
  Serial.printf("Risco do trecho %d: %s (%d pontos%s)\n", config.indiceTotem + 1, NOMES_RISCO[r.nivel], r.pontos,
                r.completo ? "" : ", DADOS INCOMPLETOS: minimo MODERADO");
  Serial.printf("  mare %d | arrecifes %d | ondas %d | chuva %d | lua %d | horario %d\n",
                r.por.mare, r.por.arrecifes, r.por.ondas, r.por.chuva, r.por.lua, r.por.horario);
}

// Calcula o risco do trecho do totem e acende as lâmpadas.
void atualizarRisco() {
  if (riscoDeTeste) {
    if ((long)(millis() - testeAte) < 0) return;
    riscoDeTeste = false;
    Serial.println("Modo de teste terminou: volta ao risco calculado.");
  }
  ResultadoRisco r = calcularRiscoDoTrecho(config.indiceTotem);
  riscoIncompleto = !r.completo;
  if (r.nivel != risco) {
    imprimirRisco(r);
    definirRisco(r.nivel);
  }
}

// Comandos do Monitor Serial:
//   BAIXO, MODERADO, ALTO  forçam o risco por 10 min (para testar as lâmpadas)
//   AUTO                   volta ao risco calculado
//   RISCO                  mostra quanto cada regra somou no trecho do totem
//   PAINEL                 mostra o JSON que a tela recebe
void lerComandoSerial() {
  if (!Serial.available()) return;
  String comando = Serial.readStringUntil('\n');
  comando.trim();
  comando.toUpperCase();
  if (comando.length() == 0) return;

  for (int r = BAIXO; r <= ALTO; r++) {
    if (comando == NOMES_RISCO[r]) {
      riscoDeTeste = true;
      testeAte = millis() + TESTE_DURA_MS;
      Serial.println("MODO DE TESTE por 10 min (AUTO volta ao risco calculado).");
      definirRisco((Risco)r);
      return;
    }
  }
  if (comando == "AUTO") {
    riscoDeTeste = false;
    ultimoCalculoRisco = millis() - CALCULAR_RISCO_A_CADA_MS;  // calcula já
    Serial.println("Risco calculado.");
    return;
  }
  if (comando == "RISCO") {
    imprimirRisco(calcularRiscoDoTrecho(config.indiceTotem));
    return;
  }
  // PAINEL: mostra no Monitor Serial o mesmo JSON que a tela recebe.
  if (comando == "PAINEL") {
    Serial.println(jsonPainel());
    return;
  }
  Serial.println("Comando desconhecido. Use: BAIXO, MODERADO, ALTO, AUTO, RISCO ou PAINEL");
}

void configurarPinos() {
  pinMode(PIN_RELE_VERMELHA, OUTPUT);
  digitalWrite(PIN_RELE_VERMELHA, RELE_DESLIGA);
  pinMode(PIN_RELE_AMARELA, OUTPUT);
  digitalWrite(PIN_RELE_AMARELA, RELE_DESLIGA);

  for (int i = 0; i < NUM_BOTOES; i++) {
    pinMode(pinos[i], INPUT_PULLUP);  // solto = HIGH, apertado = LOW
    estadoEstavel[i] = HIGH;
    ultimaLeitura[i] = HIGH;
    ultimaMudanca[i] = 0;
  }
  aplicarRisco();
}

void lerBotoes() {
  for (int i = 0; i < NUM_BOTOES; i++) {
    int leitura = digitalRead(pinos[i]);
    if (leitura != ultimaLeitura[i]) {
      ultimaLeitura[i] = leitura;
      ultimaMudanca[i] = millis();
    }
    if (millis() - ultimaMudanca[i] > DEBOUNCE_MS && leitura != estadoEstavel[i]) {
      estadoEstavel[i] = leitura;
      if (leitura == LOW) {
        Serial.print("Botao apertado: ");
        Serial.println(nomes[i]);
        enviarBotao(nomes[i]);
      }
    }
  }
}

// ---------------------------------------------------------------
// Botões -> tela (Server-Sent Events na porta 81)
// ---------------------------------------------------------------
// A tela abre http://<ip-da-placa>:81/eventos e a conexão fica aberta.
// A cada botão apertado, a placa escreve uma linha "data: NOME" nela.
// É HTTP comum: não precisa de nenhuma biblioteca extra.
WiFiServer servidorEventos(81);

const int MAX_TELAS = 4;  // quantas telas podem receber os botões ao mesmo tempo
WiFiClient telas[MAX_TELAS];

unsigned long ultimoSinal = 0;
const unsigned long INTERVALO_SINAL_MS = 15000;  // "ping" para detectar telas que saíram

// Atende uma tela nova que pediu /eventos.
void aceitarTela() {
  WiFiClient nova = servidorEventos.accept();
  if (!nova) return;

  // Espera o pedido do navegador chegar e descarta (não precisamos dele).
  unsigned long inicio = millis();
  while (nova.connected() && !nova.available() && millis() - inicio < 500) {
    delay(1);
  }
  while (nova.available()) nova.read();

  nova.print(
    "HTTP/1.1 200 OK\r\n"
    "Content-Type: text/event-stream\r\n"
    "Cache-Control: no-cache\r\n"
    "Access-Control-Allow-Origin: *\r\n"
    "Connection: keep-alive\r\n"
    "\r\n"
    ": conectado\n\n");

  // Guarda numa vaga livre; se todas estiverem ocupadas, substitui a primeira.
  for (int i = 0; i < MAX_TELAS; i++) {
    if (!telas[i].connected()) {
      telas[i] = nova;
      Serial.println("Tela conectada aos botoes");
      return;
    }
  }
  telas[0].stop();
  telas[0] = nova;
}

// Envia o nome do botão para todas as telas conectadas.
void enviarBotao(const char* nome) {
  for (int i = 0; i < MAX_TELAS; i++) {
    if (telas[i].connected()) {
      telas[i].print("data: ");
      telas[i].print(nome);
      telas[i].print("\n\n");
    }
  }
}

// De tempos em tempos manda um comentário vazio: se a tela sumiu,
// a escrita falha e a vaga é liberada.
void manterTelas() {
  if (millis() - ultimoSinal < INTERVALO_SINAL_MS) return;
  ultimoSinal = millis();
  for (int i = 0; i < MAX_TELAS; i++) {
    if (telas[i].connected()) {
      telas[i].print(": ping\n\n");
    } else {
      telas[i].stop();
    }
  }
}

// ---------------------------------------------------------------
// Servidor web
// ---------------------------------------------------------------

// Entrega o index.html que está na flash
void handleRoot() {
  File f = LittleFS.open("/index.html", "r");
  if (!f) {
    server.send(500, "text/plain", "index.html nao encontrado");
    return;
  }
  // O index.html aponta para os arquivos do build atual (nomes mudam a cada build),
  // então o navegador nunca deve usar uma cópia antiga dele.
  server.sendHeader("Cache-Control", "no-cache");
  server.streamFile(f, "text/html");
  f.close();
}

// A "API" da placa: devolve um JSON
// agora = hora certa em segundos (UTC); 0 enquanto a placa não sincronizou.
void handleStatus() {
  String json = "{\"uptime\":" + String(millis() / 1000) +
                ",\"risco\":\"" + String(NOMES_RISCO[risco]) + "\"" +
                ",\"incompleto\":" + (riscoIncompleto ? "true" : "false") +
                ",\"teste\":" + (riscoDeTeste ? "true" : "false") +
                ",\"agora\":" + String((long long)(horaCerta() ? time(nullptr) : 0)) + "}";
  server.send(200, "application/json", json);
}

// Tempo, ondas e maré (veja condicoes.h)
void handlePainel() {
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", jsonPainel());
}

// ---------------------------------------------------------------

void setup() {
  Serial.begin(115200);

  // Primeiro os pinos, para as lâmpadas já começarem num estado certo
  // enquanto o Wi-Fi conecta.
  configurarPinos();

  if (!LittleFS.begin(true)) {
    Serial.println("Erro ao montar LittleFS");
    return;
  }

  Serial.printf("\nMare Segura ligada. Motivo: %s\n", motivoReinicio());
  iniciarWatchdog();

  // Espera o Wi-Fi por até 20 s; sem rede, segue assim mesmo (vigia.h tenta de novo).
  // O endereço da placa aparece aqui quando o Wi-Fi conectar.
  conectarWifi(ssid, password);

  // Hora pela internet e busca das condições (tempo, ondas e maré).
  // Começam mesmo sem Wi-Fi: assim que a rede voltar, elas seguem sozinhas.
  iniciarRelogio();
  iniciarCondicoes();

  server.on("/", handleRoot);
  server.on("/api/status", handleStatus);
  server.on("/api/painel", handlePainel);
  // JS e CSS gerados pelo build do frontend (pasta data/assets, comprimidos em .gz).
  // O nome muda a cada build, então o navegador pode guardar em cache por 1 ano.
  server.serveStatic("/assets", LittleFS, "/assets", "max-age=31536000, immutable");
  server.serveStatic("/", LittleFS, "/");
  server.begin();
  servidorEventos.begin();

  ultimoCalculoRisco = millis() - CALCULAR_RISCO_A_CADA_MS;  // primeiro cálculo já na primeira volta
}

void loop() {
  alimentarWatchdog();   // "estou vivo": sem isso por 30 s, a placa reinicia
  vigiarWifi();
  vigiarBuscaCondicoes();

  if (millis() - ultimoCalculoRisco >= CALCULAR_RISCO_A_CADA_MS) {
    ultimoCalculoRisco = millis();
    atualizarRisco();
  }

  lerBotoes();
  lerComandoSerial();
  aceitarTela();
  manterTelas();
  server.handleClient();
}