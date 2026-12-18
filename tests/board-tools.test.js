const test = require('node:test');
const assert = require('node:assert/strict');
const { importBoard, matches, today } = require('../board-tools.js');

const task = { id: 'a1', title: 'Entregar informe', description: 'Revisar anexos', labels: ['clase'], due: '2026-12-20' };
const backup = (card = task) => ({ version: 1, lists: [{ id: 'todo', title: 'Pendiente', cards: [card] }] });

test('combina el texto de la tarea y sus etiquetas', () => {
  assert.equal(matches(task, 'CLASE informe', 'all'), true);
  assert.equal(matches(task, 'clase laboratorio', 'all'), false);
});

test('distingue vencimientos, fechas de hoy y tarjetas sin fecha', () => {
  assert.equal(matches(task, '', 'late', '2026-12-21'), true);
  assert.equal(matches(task, '', 'today', '2026-12-20'), true);
  assert.equal(matches(task, '', 'upcoming', '2026-12-19'), true);
  assert.equal(matches({ ...task, due: '' }, '', 'none'), true);
  assert.equal(today(new Date(2026, 0, 7, 23)), '2026-01-07');
});

test('reconstruye el tablero desde un respaldo versionado', () => {
  const versioned = backup();
  assert.deepEqual(importBoard(JSON.parse(JSON.stringify(versioned))), versioned.lists);
  assert.deepEqual(importBoard({ version: 1, lists: [] }), []);
});

test('rechaza fechas imposibles, versiones desconocidas y tarjetas duplicadas', () => {
  assert.throws(() => importBoard(backup({ ...task, due: '2026-02-30' })), /tarjeta inválida/);
  assert.throws(() => importBoard({ ...backup(), version: 2 }), /versión 1/);
  const repeated = backup();
  repeated.lists[0].cards.push(task);
  assert.throws(() => importBoard(repeated), /repetida/);
});
