import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { Button, Card, ErrorBox, Loading } from '../components/ui';
import Question from '../features/quiz/Question';
import '../features/quiz/quiz.css';

export default function Quiz() {
  const { noteId } = useParams();
  return <QuizSession key={noteId} noteId={Number(noteId)} />;
}

function QuizSession({ noteId }) {
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  const submitted = useRef(false);

  async function generate(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const count = Number(form.get('count'));
    const difficulty = form.get('difficulty');
    const type = form.get('type');
    setBusy(true);
    setError('');
    try {
      const result = await api('/api/quiz', {
        method: 'POST', body: JSON.stringify({ noteId, count, difficulty, type }),
      });
      if (!result?.id || result.questions?.length !== count) throw new Error('Incomplete quiz. Please try again.');
      started.current = Date.now();
      setQuiz(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function advance(choice) {
    const next = [...answers, choice];
    setAnswers(next);
    if (next.length < quiz.questions.length || submitted.current) return;
    submitted.current = true;
    const timeTaken = Math.round((Date.now() - started.current) / 1000);
    setBusy(true);
    try {
      const result = await api('/api/attempts', {
        method: 'POST', body: JSON.stringify({ quizId: quiz.id, answers: next, timeTaken }),
      });
      if (!result?.attemptId) throw new Error('Missing attempt ID.');
      navigate(`/results/${result.attemptId}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    return <ErrorBox>Select a valid note from the notes library.</ErrorBox>;
  }

  const index = answers.length;
  return (
    <div className="quiz">
      <Link to="/">← Notes</Link>
      {!quiz ? (
        <Card>
          <h1>Set up your quiz</h1>
          <p>Each question has a 30-second timer. Unanswered questions count as incorrect.</p>
          <form onSubmit={generate}>
            <label>Questions
              <select name="count">{[5, 6, 7, 8, 9, 10].map(n => <option key={n}>{n}</option>)}</select>
            </label>
            <label>Difficulty
              <select name="difficulty" defaultValue="medium">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label>Question type
              <select name="type">
                <option value="mcq">Multiple choice</option>
                <option value="true_false">True or false</option>
              </select>
            </label>
            <Button type="submit" disabled={busy}>Generate quiz</Button>
          </form>
          {busy && <Loading>Creating questions from your note…</Loading>}
          {error && <ErrorBox>{error}</ErrorBox>}
        </Card>
      ) : index < quiz.questions.length ? (
        <Question key={index} item={quiz.questions[index]} number={index + 1}
          total={quiz.questions.length} onAdvance={advance} />
      ) : busy ? <Loading>Submitting answers…</Loading> : (
        <Card>
          <h1>Your answers</h1>
          <ErrorBox>Submission failed. {error}</ErrorBox>
          <p>Your choices are kept here until you leave or reload this page.</p>
          <ol>{answers.map((choice, i) => (
            <li key={i}>{quiz.questions[i].question}<br /><strong>{choice ?? 'Unanswered'}</strong></li>
          ))}</ol>
        </Card>
      )}
    </div>
  );
}
