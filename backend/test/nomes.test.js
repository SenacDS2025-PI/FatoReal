import { test } from 'node:test';
import assert from 'node:assert/strict';
import { citadosNaPergunta } from '../src/utils/nomes.js';

const LISTA = [
  { nome: 'Lula' },
  { nome: 'Zema' },
  { nome: 'João' },
  { nome: 'João Campos' },
  { nome: 'Tabata Amaral' },
  { nome: 'Coronel' },
];
const nomes = (pergunta) => citadosNaPergunta(pergunta, LISTA).map((p) => p.nome);

test('nome de urna de uma palavra só e único é reconhecido ("Lula", "Zema")', () => {
  assert.deepEqual(nomes('Lula já foi preso?'), ['Lula']);
  assert.deepEqual(nomes('O que o Zema fez?'), ['Zema']);
});

test('palavra que aparece no nome de outra pessoa não vira evidência ("João")', () => {
  assert.deepEqual(nomes('Quem é o João?'), []);
});

test('palavra comum ou pedaço de palavra não vira político', () => {
  assert.deepEqual(nomes('O coronel votou?'), []);
  assert.deepEqual(nomes('lulalivre'), []);
});

test('só o sobrenome de nome composto continua sem virar evidência', () => {
  assert.deepEqual(nomes('O que o Amaral votou?'), []);
  assert.deepEqual(nomes('Quem é Tabata Amaral?'), ['Tabata Amaral']);
});
