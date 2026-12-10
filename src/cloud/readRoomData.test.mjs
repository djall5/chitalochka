import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRoomData } from './readRoomData.ts';

test('room load uses link credentials without reading or sending a teacher session', async () => {
  const room = { roomId: 'room', lesson: { title: 'Lesson' } };
  const result = await readRoomData('https://example.test/', 'public-key', 'room', 'hash', async (url, options) => {
    assert.equal(url, 'https://example.test/rest/v1/rpc/read_lesson_room');
    assert.equal(options.headers.apikey, 'public-key');
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(options.body), { p_room_id: 'room', p_token_hash: 'hash' });
    return Response.json(room);
  });
  assert.deepEqual(result, room);
});

test('a stalled connection is cancelled and reports a retryable error', async () => {
  let signal;
  await assert.rejects(readRoomData('https://example.test', 'key', 'room', 'hash', async (_, options) => {
    signal = options.signal; return new Promise(() => {});
  }, 15), /не ответил/);
  assert.equal(signal.aborted, true);
});

test('offline and expired-room responses are explained; a fresh retry succeeds', async () => {
  await assert.rejects(readRoomData('https://example.test', 'key', 'room', 'hash', async () => { throw new TypeError('Failed to fetch'); }), /Проверьте интернет/);
  await assert.rejects(readRoomData('https://example.test', 'key', 'room', 'hash', async () => Response.json({ message: 'Срок комнаты истёк' }, {status:400})), /Срок комнаты истёк/);
  assert.deepEqual(await readRoomData('https://example.test', 'key', 'room', 'hash', async () => Response.json({ roomId: 'room' })), {roomId: 'room'});
});
