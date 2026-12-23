import { useState } from 'react';

export default function Flashcard({ front, back, number }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <button
      type="button"
      className={`flashcard ${flipped ? 'is-flipped' : ''}`.trim()}
      onClick={() => setFlipped((current) => !current)}
      aria-pressed={flipped}
      aria-label={`Flashcard ${number}: ${flipped ? 'showing answer' : 'showing prompt'}. Click to flip.`}
    >
      <span className="flashcard-inner">
        <span className="flashcard-face flashcard-front">
          <span className="flashcard-label">Card {number} · Prompt</span>
          <span className="flashcard-text">{front}</span>
          <span className="flashcard-hint">Click to see answer</span>
        </span>
        <span className="flashcard-face flashcard-back">
          <span className="flashcard-label">Card {number} · Answer</span>
          <span className="flashcard-text">{back}</span>
          <span className="flashcard-hint">Click to see prompt</span>
        </span>
      </span>
    </button>
  );
}
