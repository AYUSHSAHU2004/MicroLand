import { useEffect, useRef, useState } from 'react';
import { Button, Card } from '../../components/ui';

export default function Question({ item, number, total, onAdvance }) {
  const [seconds, setSeconds] = useState(30);
  const [deadline] = useState(() => Date.now() + 30000);
  const [choice, setChoice] = useState(null);
  const finished = useRef(false);

  // A click and the timer can finish the same question together.
  function finish() {
    if (finished.current) return;
    finished.current = true;
    onAdvance(choice);
  }

  useEffect(() => {
    function tick() {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      if (remaining <= 0) finish();
      else setSeconds(remaining);
    }
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [deadline, choice, onAdvance]);

  return (
    <Card>
      <div className="quiz-progress">
        <span>Question {number} of {total}</span>
        <strong role="timer">{seconds}s left</strong>
      </div>
      <progress value={number} max={total} aria-label="Quiz progress" />
      <p>{item.topic}</p>
      <fieldset>
        <legend>{item.question}</legend>
        {item.options.map(option => (
          <label key={option}>
            <input type="radio" name="answer" checked={choice === option}
              onChange={() => Date.now() < deadline && setChoice(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <Button onClick={finish}>
        {number === total ? 'Submit quiz' : choice === null ? 'Skip question' : 'Next question'}
      </Button>
    </Card>
  );
}
