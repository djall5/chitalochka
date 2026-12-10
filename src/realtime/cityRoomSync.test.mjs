import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityRoomSync } from './cityRoomSync.ts';
import { applyCityAction } from '../city/cityModel.ts';

function pair() {
  let snapshot = { city: { roads: [] }, available: 1000 };
  let writes = 0;
  let teacherView, studentView;
  const sent = [];
  const teacher = new CityRoomSync({ role: 'teacher', send: message => { sent.push(message); student.receive(message, 'teacher'); }, read: async action => {
    await new Promise(resolve => setTimeout(resolve, 2));
    if (action) { snapshot = applyCityAction(snapshot, action); writes++; }
    return { studentId: 'pupil', snapshot };
  }, onState: (open, world) => teacherView = { open, world } });
  const student = new CityRoomSync({ role: 'student', send: message => { sent.push(message); teacher.receive(message, 'student'); }, read: async () => { throw new Error('Student must never call the database'); }, onState: (open, world) => studentView = { open, world } });
  return { teacher, student, sent, views: () => [teacherView, studentView], writes: () => writes };
}

test('student opens, buys, moves and closes the same city as teacher', async () => {
  const p = pair();
  await p.student.request('open');
  const bought = await p.student.request('action', { type: 'place', id: 'car', itemId: 'car', cell: 80, x: 2, y: 2, scale: 1.2, mirrored: true, direction: 'back' });
  assert.equal(bought.snapshot.available, 950);
  await p.teacher.request('action', { type: 'edit', id: 'car', x: 4, y: 3, scale: 1.3, mirrored: false });
  assert.deepEqual(...p.views());
  assert.equal(p.views()[1].world.snapshot.city.objects[0].x, 4);
  await p.student.request('close');
  assert.equal(p.views()[0].open, false);
  assert.deepEqual(...p.views());
  p.teacher.dispose(); p.student.dispose();
});

test('simultaneous commands serialize and duplicate delivery charges once', async () => {
  const p = pair(); await p.teacher.request('open');
  const a = p.student.request('action', { type: 'build', cells: [1,2] });
  const duplicate = p.sent.findLast(x => x.kind === 'request');
  p.teacher.receive(duplicate, 'student');
  const b = p.teacher.request('action', { type: 'build', cells: [3] });
  await Promise.all([a,b]);
  assert.equal(p.writes(), 2);
  assert.equal(p.views()[1].world.snapshot.available, 985);
  assert.deepEqual(p.views()[1].world.snapshot.city.roads, [1,2,3]);
  p.teacher.dispose(); p.student.dispose();
});

test('errors reach the student; heartbeat restores state and older state is ignored', async () => {
  const p = pair(); await p.student.request('open');
  await assert.rejects(p.student.request('action', { type: 'place', id: 'bad', itemId: 'car', cell: -1 }), /./);
  await p.student.request('action', { type: 'build', cells: [4] });
  const old = p.sent.find(x => x.kind === 'state');
  p.teacher.broadcast();
  p.student.receive(old, 'teacher');
  assert.equal(p.views()[1].world.snapshot.available, 995);
  const newcomer = new CityRoomSync({ ...p.student.options, onState: (open, world) => { assert.equal(open, true); assert.equal(world.snapshot.available, 995); } });
  newcomer.receive(p.sent.findLast(x => x.kind === 'state'), 'teacher');
  p.teacher.dispose(); p.student.dispose(); newcomer.dispose();
});
