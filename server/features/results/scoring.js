// Compares each selected option with the stored answer. null = not answered = wrong.
function scoreAnswers(questions, selectedAnswers) {
  return questions.map((question, index) => ({
    index,
    question: question.question,
    options: question.options,
    selected: selectedAnswers[index],
    answer: question.answer,
    explanation: question.explanation || '',
    topic: question.topic || 'General',
    is_correct: selectedAnswers[index] === question.answer,
  }));
}

// Every answer is counted in exactly one topic, so topic scores add up to the total.
function scoreByTopic(answers) {
  const topics = new Map();
  for (const answer of answers) {
    const row = topics.get(answer.topic) || { topic: answer.topic, correct: 0, total: 0 };
    row.total += 1;
    if (answer.is_correct) row.correct += 1;
    topics.set(answer.topic, row);
  }
  return [...topics.values()];
}

module.exports = { scoreAnswers, scoreByTopic };
