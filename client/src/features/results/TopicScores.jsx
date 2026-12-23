import { Card } from '../../components/ui.jsx';

const WEAK_BELOW = 60; // from CONTRACT.md

export default function TopicScores({ topics }) {
  return (
    <Card>
      <h2>Score by topic</h2>
      <ul className="topic-list">
        {topics.map(({ topic, correct, total }) => {
          const percent = (correct / total) * 100;
          const weak = percent < WEAK_BELOW;
          return (
            <li key={topic}>
              <div className="topic-row">
                <span>{topic}{weak && <span className="weak-tag">Weak</span>}</span>
                <span>{correct} / {total}</span>
              </div>
              <div className="topic-bar" aria-hidden="true">
                <div className={weak ? 'weak' : ''} style={{ width: `${percent}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
