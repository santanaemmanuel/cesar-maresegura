import regiao from '../../coleta-dados/regiao.json'

// Configuração deste totem.

// Trecho onde o totem está instalado: o campo "trecho_do_totem" do
// coleta-dados/regiao.json (igual a um "nome" da lista "locais"). É o trecho
// que a tela mostra ao ligar, ao apertar HOME e depois de um tempo sem uso,
// e o que comanda as lâmpadas.
export const TRECHO_DO_TOTEM: string = regiao.trecho_do_totem

// Depois de quanto tempo sem ninguém mexer a tela volta sozinha para o
// trecho do totem (em milissegundos).
export const VOLTAR_AO_INICIO_APOS_MS = 20_000
