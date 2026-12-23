const test = require('node:test');
const assert = require('node:assert/strict');
const { validateQuiz, publicQuestions } = require('./questions');

const note = '## Transport\n**TCP** is _reliable_.\n## Network\nIP routes packets.';
function fixture() {
  return { questions: Array.from({ length: 5 }, (_, i) => ({
    question: `Question ${i}?`, options: ['TCP', 'UDP', 'IP', 'DNS'], answer: 'TCP',
    explanation: 'TCP is reliable.', topic: 'Transport', source_quote: 'tcp IS   reliable!',
  })) };
}

test('matches formatted quotes and exposes only public fields', () => {
  const data = fixture();
  validateQuiz(data, note, 5, 'mcq');
  assert.deepEqual(publicQuestions(data.questions)[0], {
    index: 0, question: 'Question 0?', options: ['TCP', 'UDP', 'IP', 'DNS'], topic: 'Transport',
  });
});

test('requires exact count', () => {
  assert.throws(() => validateQuiz(fixture(), note, 6, 'mcq'), /exactly/);
});

for (const [name, patch] of Object.entries({
  repeated: { question: '**QUESTION 1!**' },
  empty: { question: '  ' },
  short: { options: ['TCP', 'UDP'] },
  duplicate: { options: ['TCP', 'UDP', 'IP', ' tcp '] },
  blank: { options: ['TCP', 'UDP', 'IP', ' '] },
  answer: { answer: 'A' },
  explanation: { explanation: ' ' },
  topic: { topic: 'Other' },
  invented: { source_quote: 'UDP is reliable' },
  punctuation: { source_quote: '***' },
})) {
  test(`rejects invalid question: ${name}`, () => {
    const data = fixture();
    Object.assign(data.questions[0], patch);
    assert.throws(() => validateQuiz(data, note, 5, 'mcq'));
  });
}

test('true/false requires both options and allows short topics for unsectioned notes', () => {
  const data = fixture();
  for (const item of data.questions) {
    item.options = ['True', 'False'];
    item.answer = 'True';
  }
  const check = () => validateQuiz(data, 'TCP is reliable.', 5, 'true_false');
  check();
  data.questions[0].topic = 'This topic has far too many words';
  assert.throws(check, /topic/);
  data.questions[0].topic = 'TCP';
  data.questions[0].options = ['True', 'Maybe'];
  assert.throws(check, /options/);
});
