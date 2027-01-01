import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatReadingMarkdown } from '../public/js/core/reading.js';

const at = new Date(2026, 11, 13, 9, 5);
const deck = { id: 'rws', name: 'Rider Waite' };
const position = (patch = {}) => ({
  name: 'Uno', description: 'Lectura principal', location: { x: 0, y: 0 }, rotation: 0, card: null, ...patch,
});
const read = (positions) => formatReadingMarkdown({
  deck, spread: { id: 'celtic-cross', name: 'Cruz celta', positions }, at,
});

test('la cabecera lleva la fecha y la baraja', () => {
  const md = read([position()]);
  assert.match(md, /^# Lectura 2026-12-13 09:05/m);
  assert.match(md, /\*\*Baraja:\*\* Rider Waite \(rws\)/);
});

test('una posición vacía se marca con guion largo', () => {
  assert.match(read([position()]), /\*\*Carta:\*\* —/);
});

test('una carta boca abajo no revela su texto', () => {
  const md = read([position({ card: { name: 'La Luna', faceUp: false, description: 'Secreto' } })]);
  assert.match(md, /\*\*Carta:\*\* \(boca abajo, sin revelar\)/);
  assert.equal(md.includes('Secreto'), false);
});

test('una carta invertida se etiqueta y conserva la lectura al derecho', () => {
  const card = {
    name: 'La Luna', faceUp: true, reversed: true,
    description: 'Al derecho', 'description-inverted': 'Invertida', 'description-extra': 'Datos',
  };
  const md = read([position({ card })]);
  assert.match(md, /\*\*Carta:\*\* La Luna · Invertida/);
  assert.match(md, /Invertida/);
  assert.match(md, /\[Al derecho: Al derecho\]/);
});

test('los datos extra se copian entre corchetes', () => {
  const card = { name: 'La Luna', faceUp: true, description: 'Al derecho', 'description-extra': 'Dato extra' };
  assert.match(read([position({ card })]), /\[Datos: Dato extra\]/);
});

test('la lectura alternativa de la posición se copia entre corchetes', () => {
  assert.match(read([position({ 'description-alt': 'Otra lectura' })]), /\[Alternativa: Otra lectura\]/);
});

test('una posición sin descripción se marca con guion largo', () => {
  const empty = position({ description: undefined });
  assert.match(read([empty]), /\*\*Posición:\*\* —/);
});

test('el documento termina en un único salto de línea', () => {
  const md = read([position()]);
  assert.equal(md.endsWith('\n'), true);
  assert.equal(md.endsWith('\n\n'), false);
});
