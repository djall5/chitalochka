import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCityAction, roadLine, normalizeCity, CITY_COLS } from './cityModel.ts';

test('roads charge only new cells; retries cannot spend twice', () => {
  const start = { city: { roads: [] }, available: 35 };
  const action = { type: 'build', cells: [0, 1, 1, 2] };
  const built = applyCityAction(start, action);
  assert.equal(built.available, 20);
  assert.deepEqual(applyCityAction(built, action), built);
  assert.deepEqual(start.city.roads, []);
});
test('removal refunds only existing roads once', () => {
  const start = { city: { roads: [1, 2] }, available: 0 };
  const action = { type: 'remove', cells: [1, 1, 7] };
  const removed = applyCityAction(start, action);
  assert.equal(removed.available, 5);
  assert.deepEqual(removed.city.roads, [2]);
  assert.deepEqual(applyCityAction(removed, action), removed);
});
test('insufficient funds and out-of-bounds coordinates leave state unchanged', () => {
  const start = { city: { roads: [] }, available: 4 };
  assert.throws(() => applyCityAction(start, { type: 'build', cells: [0] }));
  for (const cell of [-1, 480, 0.5, '1']) assert.throws(() => applyCityAction(start, { type: 'build', cells: [cell] }));
  assert.equal(start.available, 4);
  assert.deepEqual(start.city.roads, []);
});
test('fast diagonal drags remain connected without crossing row edges', () => {
  for (const [start, end] of [[0, 479], [39, 40], [479, 0]]) {
    const cells = roadLine(start, end);
    assert.equal(cells[0], start); assert.equal(cells.at(-1), end);
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1], b = cells[i];
      assert.equal(Math.abs(a % CITY_COLS - b % CITY_COLS) + Math.abs(Math.floor(a / CITY_COLS) - Math.floor(b / CITY_COLS)), 1);
    }
  }
});
test('new or malformed city state starts empty and ignores invalid cells', () => {
  assert.deepEqual(normalizeCity(null), { roads: [] });
  assert.deepEqual(normalizeCity({ roads: [1, 1, -1, 480, '2', null, 2] }), { roads: [1, 2] });
});

test('buildings use the shared wallet and purchase retries are idempotent', () => {
  const start = { city: { roads: [] }, available: 200 };
  const action = { type: 'place', itemId: 'library', cell: 0, id: 'library-1' };
  const built = applyCityAction(start, action);
  assert.equal(built.available, 80);
  assert.equal(built.city.objects[0].paid, 120);
  assert.deepEqual(applyCityAction(built, action), built);
  assert.throws(() => applyCityAction(built, { ...action, cell: 10 }));
  const removed = applyCityAction(built, { type: 'removeObject', id: action.id });
  assert.equal(removed.available, 200);
  assert.deepEqual(applyCityAction(removed, { type: 'removeObject', id: action.id }), removed);
});
test('roads, buildings and decor cannot overlap and footprints stay inside the map', () => {
  const start = { city: { roads: [8] }, available: 1000 };
  const place = { type: 'place', itemId: 'police', cell: 0, id: 'police-1' };
  const built = applyCityAction(start, place);
  assert.throws(() => applyCityAction(built, { type: 'build', cells: [41] }));
  for (const cell of [1, 8, 39, 479]) assert.throws(() => applyCityAction(built, { type: 'place', itemId: 'flowers', cell, id: 'flowers-1' }));
  assert.equal(applyCityAction(built, { type: 'place', itemId: 'flowers', cell: 4, id: 'flowers-2' }).available, 855);
});
test('unknown items and insufficient balance cannot create objects', () => {
  const start = { city: { roads: [] }, available: 10 };
  for (const itemId of ['library', 'tree', 'unknown']) assert.throws(() => applyCityAction(start, { type: 'place', itemId, cell: 0, id: 'test' }));
  assert.equal(start.city.objects, undefined);
});
