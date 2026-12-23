export function readiness({ attempts, topics }) {
  const total = attempts.reduce((sum, a) => sum + a.total, 0);
  const correct = attempts.reduce((sum, a) => sum + a.score, 0);
  const accuracy = total ? 100 * correct / total : 0;
  const mastered = topics.filter(t => !t.weak).length;
  const coverage = topics.length ? 100 * mastered / topics.length : accuracy;
  const score = Math.round(0.7 * accuracy + 0.3 * coverage);
  return { score, accuracy, correct, total, mastered };
}

export function revisionPlan(topics, days, minutes, today = new Date()) {
  // Give weak topics a second session before repeating the whole cycle.
  const queue = [...topics, ...topics.filter(t => t.weak)];
  if (!queue.length) return [];
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const topic = queue[i % queue.length];
    const repeated = i >= topics.length;
    let task = 'Explain the main idea from memory, then check your notes.';
    if (topic.weak) task = 'Review missed answers and write one corrected example.';
    if (repeated) task = 'Retest without notes and compare with your last score.';
    return {
      date: date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      title: topic.topic || 'Uncategorized',
      task, minutes,
    };
  });
}

export function filterQuery({ title, difficulty, start, end }) {
  const params = new URLSearchParams();
  if (title) params.set('title', title);
  if (difficulty) params.set('difficulty', difficulty);
  // Use local midnight through the start of the next day, including DST changes.
  if (start) params.set('from', new Date(start + 'T00:00').toISOString());
  if (end) {
    const until = new Date(end + 'T00:00');
    until.setDate(until.getDate() + 1);
    params.set('until', until.toISOString());
  }
  return params.size ? '?' + params.toString() : '';
}
