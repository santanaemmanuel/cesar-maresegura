// Maré Segura - cálculo do risco de banho
// ---------------------------------------------------------------
// C++ puro (nada específico do Arduino), para dar para testar no PC.
//
// O risco de cada trecho vem de uma pontuação: cada regra soma pontos
// e o total define o nível.
//
//     menos de 4 pontos ........ BAIXO
//     de 4 a 6 pontos .......... MODERADO
//     7 pontos ou mais ......... ALTO
//
// Todos os números da fórmula estão aqui embaixo, em "regras": para
// ajustar a fórmula, mude só esses valores.
//
// BAIXO nunca quer dizer "mar seguro". E se faltar algum dado (sem hora
// certa, ou tempo/ondas velhos), o resultado nunca fica abaixo de MODERADO.
#pragma once

#include <cmath>
#include <ctime>

enum Risco { BAIXO, MODERADO, ALTO };
const char* const NOMES_RISCO[] = {"BAIXO", "MODERADO", "ALTO"};

namespace regras {
// --- Níveis (em pontos) ---
constexpr int A_PARTIR_DE_MODERADO = 4;
constexpr int A_PARTIR_DE_ALTO = 7;

// --- Maré (altura na régua da tábua da Marinha, em metros) ---
constexpr float MARE_BAIXA_ATE_M = 0.8f;  // abaixo disso: 0 pontos
constexpr float MARE_MEDIA_ATE_M = 1.3f;  // de 0,8 até 1,3: PONTOS_MARE_MEDIA; acima: PONTOS_MARE_ALTA
constexpr int PONTOS_MARE_MEDIA = 4;
constexpr int PONTOS_MARE_ALTA = 7;

// --- Arrecifes ---
// Só somam com maré média ou alta (a partir de MARE_BAIXA_ATE_M): com a maré
// baixa os arrecifes formam piscinas protegidas; com a maré cheia a água
// passa por cima e as aberturas entre eles criam correntes.
constexpr int PONTOS_ARRECIFES = 4;

// --- Ondas (altura em metros, no mar aberto) ---
constexpr float ONDAS_ATENCAO_M = 1.5f;  // a partir daqui: PONTOS_ONDAS_ATENCAO
constexpr float ONDAS_PERIGO_M = 2.0f;   // a partir daqui: PONTOS_ONDAS_PERIGO (sozinhas já dão ALTO)
constexpr int PONTOS_ONDAS_ATENCAO = 2;
constexpr int PONTOS_ONDAS_PERIGO = 7;

// --- Chuva (código de tempo do Open-Meteo: garoa, chuva, pancadas, trovoada) ---
constexpr int PONTOS_CHUVA = 2;

// --- Lua nova ou cheia (4 fases, como no registro do CEMIT) ---
constexpr int PONTOS_LUA = 1;

// --- Fora do horário de sol (hora local) ---
constexpr int SOL_COMECA_MIN = 6 * 60;         // 06:00
constexpr int SOL_TERMINA_MIN = 16 * 60 + 30;  // 16:30
constexpr int PONTOS_FORA_DO_SOL = 1;
}  // namespace regras

struct EntradaRisco {
  bool temHora = false;  // a placa já sabe a hora certa
  time_t agora = 0;      // segundos UTC
  int fusoMin = 0;       // fuso do local em minutos (Recife: -180)

  bool temMare = false;
  float mareM = 0;       // altura na régua da tábua

  bool temOndas = false;
  float ondasM = 0;

  bool temTempo = false;
  int codigoTempo = 0;   // código WMO do Open-Meteo

  bool arrecifes = false;  // o trecho tem arrecifes
};

// Quanto cada regra somou.
struct PontosRisco {
  int mare = 0;
  int arrecifes = 0;
  int ondas = 0;
  int chuva = 0;
  int lua = 0;
  int horario = 0;
};

struct ResultadoRisco {
  Risco nivel = MODERADO;
  int pontos = 0;
  bool completo = false;  // false = faltou algum dado: o nível é no mínimo MODERADO
  PontosRisco por;
};

// 06/01/2000 18:14 UTC, uma lua nova de referência.
constexpr long long LUA_NOVA_REFERENCIA_S = 947182440LL;
constexpr double CICLO_LUA_S = 29.530588853 * 86400.0;

// Lua nova ou cheia: no oitavo do ciclo ao redor da lua nova e da cheia
// (cerca de 3,7 dias para cada lado).
inline bool luaNovaOuCheia(time_t agora) {
  double fase = std::fmod((double)(agora - LUA_NOVA_REFERENCIA_S), CICLO_LUA_S) / CICLO_LUA_S;
  if (fase < 0) fase += 1;
  return fase < 0.125 || fase >= 0.875 || (fase >= 0.375 && fase < 0.625);
}

// Minutos desde a meia-noite, na hora local.
inline int minutoDoDia(time_t agora, int fusoMin) {
  long long local = (long long)agora + fusoMin * 60LL;
  return (int)(((local % 86400) + 86400) % 86400 / 60);
}

inline bool foraDoHorarioDeSol(time_t agora, int fusoMin) {
  int m = minutoDoDia(agora, fusoMin);
  return m < regras::SOL_COMECA_MIN || m > regras::SOL_TERMINA_MIN;
}

// Códigos do Open-Meteo: 51-57 garoa, 61-67 chuva, 80-82 pancadas, 95-99 trovoada.
inline bool choveNoCodigo(int codigo) {
  return (codigo >= 51 && codigo <= 67) || (codigo >= 80 && codigo <= 82) || codigo >= 95;
}

inline ResultadoRisco calcularRisco(const EntradaRisco& e) {
  using namespace regras;
  ResultadoRisco r;
  PontosRisco& p = r.por;

  if (e.temMare) {
    p.mare = e.mareM < MARE_BAIXA_ATE_M ? 0 : e.mareM <= MARE_MEDIA_ATE_M ? PONTOS_MARE_MEDIA : PONTOS_MARE_ALTA;
    if (e.arrecifes && e.mareM >= MARE_BAIXA_ATE_M) p.arrecifes = PONTOS_ARRECIFES;
  }
  if (e.temOndas) {
    p.ondas = e.ondasM >= ONDAS_PERIGO_M ? PONTOS_ONDAS_PERIGO : e.ondasM >= ONDAS_ATENCAO_M ? PONTOS_ONDAS_ATENCAO : 0;
  }
  if (e.temTempo && choveNoCodigo(e.codigoTempo)) p.chuva = PONTOS_CHUVA;
  if (e.temHora) {
    if (luaNovaOuCheia(e.agora)) p.lua = PONTOS_LUA;
    if (foraDoHorarioDeSol(e.agora, e.fusoMin)) p.horario = PONTOS_FORA_DO_SOL;
  }

  r.pontos = p.mare + p.arrecifes + p.ondas + p.chuva + p.lua + p.horario;
  r.nivel = r.pontos >= A_PARTIR_DE_ALTO ? ALTO : r.pontos >= A_PARTIR_DE_MODERADO ? MODERADO : BAIXO;

  // Sem algum dos dados, a conta pode estar subestimada: nunca passa de MODERADO para baixo.
  r.completo = e.temHora && e.temMare && e.temOndas && e.temTempo;
  if (!r.completo && r.nivel == BAIXO) r.nivel = MODERADO;
  return r;
}
