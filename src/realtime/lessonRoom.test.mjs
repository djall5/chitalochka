import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LessonRoom } from './lessonRoom.ts';

function network() {
  const channels = [];
  const sent = [];
  const makeClient = () => ({
    channel: () => {
      const handlers = new Map();
      const ch = {
        on(type, filter, callback) { handlers.set(`${type}:${filter.event}`, callback); return ch; },
        subscribe(callback) { queueMicrotask(() => callback('SUBSCRIBED')); return ch; },
        async track() {}, presenceState() { return {}; },
        async send(message) { sent.push(message); for (const peer of channels) if(peer!==ch) peer.receive(message); return 'ok'; },
        receive(message) { handlers.get(`broadcast:${message.event}`)?.({payload:message.payload}); },
        presence() { handlers.get('presence:sync')?.(); },
      };
      channels.push(ch); return ch;
    },
    async removeChannel() {},
  });
  return { channels, sent, teacher: new LessonRoom(makeClient()), student: new LessonRoom(makeClient()) };
}
const id='12345678-1234-1234-1234-123456789012';

test('only teacher view controls steps; a stale student cannot roll the teacher back', async () => {
  const p=network(); let teacherUpdates=0; let studentView;
  p.teacher.setCallbacks({onView:()=>teacherUpdates++});
  p.student.setCallbacks({onView:view=>studentView=view});
  await p.teacher.host(id,'Teacher'); await p.student.join(id,'Student');
  p.teacher.publishView({currentStep:2,score:140,showCompletion:false});
  p.student.publishView({currentStep:0,score:0,showCompletion:false});
  // Also protect the teacher from an older pupil tab that still sends views.
  p.channels[0].receive({event:'lesson-view',payload:{currentStep:0,score:0,showCompletion:false}});
  assert.equal(teacherUpdates,0); assert.equal(studentView.currentStep,2);
  assert.equal(p.sent.filter(x=>x.event==='lesson-view').length,1);
});

test('presence resends latest teacher view to a student joining or reconnecting late', async () => {
  const p=network(); let studentView;
  await p.teacher.host(id,'Teacher');
  p.teacher.publishView({currentStep:3,score:90,showCompletion:true});
  p.student.setCallbacks({onView:view=>studentView=view}); await p.student.join(id,'Student');
  p.channels[0].presence();
  assert.deepEqual(studentView,{currentStep:3,score:90,showCompletion:true});
});

test('answers still travel from pupil to teacher without peer score/view feedback', async () => {
  const p=network();let teacherScore=0;let studentUpdates=0;
  p.teacher.setCallbacks({onProgress:score=>teacherScore=score});
  p.student.setCallbacks({onProgress:()=>studentUpdates++});
  await p.teacher.host(id,'Teacher');await p.student.join(id,'Student');
  await p.student.publishProgress(150);
  assert.equal(teacherScore,150);assert.equal(studentUpdates,0);
});
