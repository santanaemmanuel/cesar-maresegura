// Maré Segura - cálculo da maré
// ---------------------------------------------------------------
// C++ puro (nada específico do Arduino), para dar para testar no PC.
//
// Fonte principal: tábua de marés da Marinha (arquivo /placa/mare.txt,
// gerado pelo build do painel a partir de coleta-dados/tabuas/).
// Sem tábua para a data: série horária do Open-Meteo com o ajuste
// "ajuste_open_meteo" do regiao.json (mesma regra da coleta em Python).
//
// Todas as horas são em segundos UTC (time_t); a tela converte para o
// horário local.
#pragma once

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <vector>

constexpr double PI_MARE = 3.14159265358979323846;

struct EventoMare {
  time_t hora = 0;  // 0 = desconhecido
  float altura = 0;
};

struct SituacaoMare {
  bool ok = false;
  float altura = 0;        // na referência da tábua (zero da tábua)
  float acimaDaMedia = 0;  // positivo = acima do nível médio do mar
  bool subindo = false;
  EventoMare proximaAlta;
  EventoMare proximaBaixa;
};

// ---------------------------------------------------------------
// Tábua da Marinha: lista das marés altas e baixas do ano.
// ---------------------------------------------------------------
class TabuaMare {
 public:
  // Uma linha do arquivo. A primeira é "nivel_medio_m 1.28";
  // as outras, "<hora UTC em segundos> <altura em cm>".
  bool lerLinha(const char* linha) {
    float valor;
    if (sscanf(linha, "nivel_medio_m %f", &valor) == 1) {
      nivelMedio_ = valor;
      return true;
    }
    long long hora;
    int cm;
    if (sscanf(linha, "%lld %d", &hora, &cm) != 2) return false;
    if (!horas_.empty() && hora <= horas_.back()) return false;  // fora de ordem
    horas_.push_back((time_t)hora);
    cm_.push_back((int16_t)cm);
    return true;
  }

  size_t tamanho() const { return horas_.size(); }
  time_t validaAte() const { return horas_.empty() ? 0 : horas_.back(); }

  // Maré no momento `agora`. ok = false se a tábua não cobre esse momento.
  SituacaoMare em(time_t agora) const {
    SituacaoMare s;
    size_t n = horas_.size();
    // Primeiro evento depois de agora (busca binária).
    size_t i = 0, fim = n;
    while (i < fim) {
      size_t meio = (i + fim) / 2;
      if (horas_[meio] <= agora) i = meio + 1; else fim = meio;
    }
    if (i == 0 || i >= n) return s;

    // Entre duas marés, a altura segue a "regra do cosseno",
    // a mesma usada para ler a tábua à mão.
    float a1 = altura(i - 1), a2 = altura(i);
    double fracao = double(agora - horas_[i - 1]) / double(horas_[i] - horas_[i - 1]);
    s.altura = a1 + (a2 - a1) * (1 - cos(PI_MARE * fracao)) / 2;
    s.acimaDaMedia = s.altura - nivelMedio_;
    s.subindo = a2 > a1;
    for (size_t j = i; j < i + 2 && j < n; j++) {
      bool alta = altura(j) > altura(j - 1);
      EventoMare& e = alta ? s.proximaAlta : s.proximaBaixa;
      e.hora = horas_[j];
      e.altura = altura(j);
    }
    s.ok = true;
    return s;
  }

 private:
  float altura(size_t i) const { return cm_[i] / 100.0f; }
  float nivelMedio_ = 0;
  std::vector<time_t> horas_;
  std::vector<int16_t> cm_;  // em cm, para ocupar menos memória
};

// ---------------------------------------------------------------
// Sem tábua: série horária do Open-Meteo (nível médio do mar).
// O modelo adianta a maré em relação à tábua (`atrasoMin`) e mede
// a partir de outro zero (`ajusteM`), medidos comparando os dois.
// ---------------------------------------------------------------
inline SituacaoMare mareDoOpenMeteo(const time_t* horas, const float* alturas, int n,
                                    time_t agora, float ajusteM, int atrasoMin) {
  SituacaoMare s;
  time_t momento = agora - (time_t)atrasoMin * 60;
  int i = 0;
  while (i < n - 1 && horas[i + 1] <= momento) i++;
  if (n < 3 || momento < horas[0] || i >= n - 1) return s;

  double fracao = double(momento - horas[i]) / double(horas[i + 1] - horas[i]);
  float nivel = alturas[i] + (alturas[i + 1] - alturas[i]) * fracao;
  s.acimaDaMedia = nivel;
  s.altura = nivel + ajusteM;
  s.subindo = alturas[i + 1] > alturas[i];

  for (int j = i + 1; j < n - 1; j++) {
    bool alta = alturas[j - 1] < alturas[j] && alturas[j] >= alturas[j + 1];
    bool baixa = alturas[j - 1] > alturas[j] && alturas[j] <= alturas[j + 1];
    EventoMare* e = alta ? &s.proximaAlta : baixa ? &s.proximaBaixa : nullptr;
    if (e && e->hora == 0) {
      e->hora = horas[j] + (time_t)atrasoMin * 60;
      e->altura = alturas[j] + ajusteM;
    }
  }
  s.ok = true;
  return s;
}
