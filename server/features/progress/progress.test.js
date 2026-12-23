const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
process.env.DATABASE_PATH = ':memory:';
const { db } = require('../../db');
const { validateInsights, insightPrompt } = require('./insights');

test('filtered progress, readiness, timetable and AI evidence', async t => {
  const { filterQuery, readiness, revisionPlan } = await import('../../../client/src/features/progress/plan.js');
  const app = express();
  app.use('/api/progress', require('../../routes/progress'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.close(); db.close(); });
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/progress';
  const get = async query => (await fetch(url + query)).json();
  assert.deepEqual(await get(''), { attempts: [], topics: [] });
  assert.equal((await fetch(url + '/insights', { method: 'POST' })).status, 400);
  assert.equal((await fetch(url + '?difficulty=bad')).status, 400);
  assert.equal((await fetch(url + '?from=oops')).status, 400);

  db.exec(`
    INSERT INTO quizzes (note_id, difficulty, type, created_at)
    VALUES (1,'hard','mcq','2026-01-01');
    INSERT INTO attempts (note_title, quiz_id, score, total, created_at)
    VALUES ('Networks',1,2,5,'2026-01-03T12:00:00Z'), ('Other',NULL,4,5,'2026-01-01T12:00:00Z');
  `);
  const insert = db.prepare(`
    INSERT INTO attempt_answers (attempt_id, question_index, question, answer, topic, is_correct)
    VALUES (?, ?, 'Question', 'Correct answer', ?, ?)
  `);
  for (let i = 0; i < 5; i++) {
    insert.run(1, i, 'TCP', Number(i < 2));
    insert.run(2, i, 'TCP', Number(i < 4));
  }
  const all = await get('');
  assert.deepEqual(all.attempts.map(a => a.percent), [80, 40]);
  assert.deepEqual(all.topics, [{ topic: 'TCP', correct: 6, total: 10, percent: 60, weak: false }]);
  assert.equal(readiness(all).score, 72);
  const hard = await get('?difficulty=hard');
  assert.equal(hard.topics[0].weak, true);
  assert.equal(readiness(hard).score, 28);
  assert.deepEqual(await get('?title=Networks'), hard);
  const date = new Date('2026-01-03T12:00:00Z');
  const local = [date.getFullYear(), ...[date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2,'0'))].join('-');
  assert.deepEqual(await get(filterQuery({ start: local, end: local })), hard);
  assert.deepEqual(await get('?title=Other&difficulty=hard'), { attempts: [], topics: [] });
  const days = revisionPlan(hard.topics, 3, 15, date);
  assert.equal(days.length, 3);
  assert.equal(days[0].minutes, 15);
  assert.notEqual(days[0].date, days[1].date);
  assert.deepEqual(revisionPlan([], 7, 30), []);
  assert.throws(() => validateInsights({ insight: 'Ok', pattern: '', action: 'Try again' }));
  assert.throws(() => validateInsights(null));
  assert.doesNotMatch(insightPrompt(all, []), /Networks|Other/);
  db.exec('DELETE FROM quizzes');
  assert.deepEqual(await get(''), all);
});
