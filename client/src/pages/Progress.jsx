import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { Button, Card, ErrorBox, Loading } from '../components/ui.jsx';
import { filterQuery, readiness, revisionPlan } from '../features/progress/plan.js';
import { downloadReport } from '../features/progress/report.js';
import '../features/progress/progress.css';

function formatPercent(value) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
}

function ScoreTrend({ attempts }) {
  return (
    <Card>
      <h2>Score trend</h2>
      <p>Quiz attempts from oldest to newest</p>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={attempts} margin={{ top: 12, right: 18, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="id" tickFormatter={id => '#' + id} minTickGap={20} />
          <YAxis domain={[0, 100]} unit="%" width={52} />
          <Tooltip
            labelFormatter={id => attempts.find(attempt => attempt.id === id)?.note_title}
            formatter={value => [formatPercent(value), 'Score']}
          />
          <Line type="linear" dataKey="percent" stroke="#4f46e5" strokeWidth={3}
            dot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}

function TopicScores({ topics }) {
  return (
    <Card>
      <h2>Topic scores</h2>
      <p>Weakest first · Below 60% is weak</p>
      {topics.length === 0 && <p>No topic answers recorded yet.</p>}
      {topics.map(({ topic, weak, percent, correct, total }) => (
        <div className="progress-row" key={topic}>
          <div>
            <strong>{topic || 'Uncategorized'}</strong>
            <small>{correct} of {total} correct</small>
          </div>
          <div className="progress-score">
            {weak && <span className="progress-weak">Weak</span>}
            <strong>{formatPercent(percent)}</strong>
          </div>
        </div>
      ))}
    </Card>
  );
}

function AttemptHistory({ attempts }) {
  return (
    <Card>
      <h2>Attempt history</h2>
      {[...attempts].reverse().map(attempt => (
        <div className="progress-row" key={attempt.id}>
          <div>
            <strong>{attempt.note_title}</strong>
            <small>
              #{attempt.id} · <time dateTime={attempt.created_at}>
                {new Date(attempt.created_at).toLocaleString()}
              </time>
            </small>
          </div>
          <div className="progress-score">
            <strong>{attempt.score}/{attempt.total} ({formatPercent(attempt.percent)})</strong>
            <Link to={`/results/${attempt.id}`}>View results</Link>
          </div>
        </div>
      ))}
    </Card>
  );
}

const initialFilters = { title: '', difficulty: '', start: '', end: '' };

function Filters({ filters, setFilters, titles }) {
  function change(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value });
  }
  return (
    <div className="progress-controls">
      <label>Note title
        <select name="title" value={filters.title} onChange={change}>
          <option value="">All notes</option>
          {titles.map(title => <option key={title}>{title}</option>)}
        </select>
      </label>
      <label>Difficulty
        <select name="difficulty" value={filters.difficulty} onChange={change}>
          <option value="">All levels</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <label>From<input type="date" name="start" value={filters.start} onChange={change} /></label>
      <label>Through<input type="date" name="end" value={filters.end} onChange={change} /></label>
      <Button className="progress-light" onClick={() => setFilters(initialFilters)}>Reset</Button>
    </div>
  );
}

function Dashboard({ data, filters, query, days, minutes, setDays, setMinutes }) {
  const [insights, setInsights] = useState(null);
  const [busy, setBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [pdfError, setPdfError] = useState('');
  const stats = readiness(data);
  const plan = revisionPlan(data.topics, days, minutes);

  async function analyze() {
    setBusy(true);
    setAiError('');
    try {
      setInsights(await api('/api/progress/insights' + query, { method: 'POST' }));
    } catch (err) {
      setAiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function exportPdf() {
    setPdfError('');
    try {
      downloadReport({ data, stats, filters, plan, insights });
    } catch {
      setPdfError('Could not create the PDF. Try a smaller date range.');
    }
  }

  return (
    <>
      <Card className="progress-readiness">
        <div>
          <h2>Exam readiness</h2>
          <strong>{stats.score}<small> / 100</small></strong>
        </div>
        <div>
          <b>{formatPercent(stats.accuracy)} accuracy · {stats.correct}/{stats.total} correct</b>
          <p>{data.attempts.length} attempts · {stats.mastered} of {data.topics.length} topics at 60% or above</p>
          <small>Practice estimate based on 70% accuracy and 30% share of topics at or above 60%.
            Without topics, only accuracy counts. This score cannot predict an exam result.</small>
        </div>
        <Button onClick={exportPdf}>Download PDF</Button>
      </Card>
      {pdfError && <ErrorBox>{pdfError}</ErrorBox>}
      <div className="progress-summary">
        <ScoreTrend attempts={data.attempts} />
        <TopicScores topics={data.topics} />
      </div>
      <Card>
        <h2>AI performance insights</h2>
        <p>Analyze this selection using scores, topic names and up to 12 recent missed questions
          with your choices and correct answers. These are sent to the configured AI provider.</p>
        <Button disabled={busy} onClick={analyze}>{insights ? 'Refresh analysis' : 'Analyze performance'}</Button>
        {busy && <Loading>Reviewing your attempts…</Loading>}
        {aiError && <ErrorBox>{aiError}</ErrorBox>}
        {insights && <div className="progress-insights">
          <div><h3>Performance</h3>{insights.insight}</div>
          <div><h3>Mistake patterns</h3>{insights.pattern}</div>
          <div><h3>Next exercise</h3>{insights.action}</div>
        </div>}
      </Card>
      <Card>
        <h2>Revision timetable</h2>
        <p>Start with the weakest topics. Weak topics get an extra review each cycle.</p>
        <div className="progress-controls">
          <label>Plan length
            <select value={days} onChange={e => setDays(Number(e.target.value))}>
              {[3, 5, 7, 14].map(n => <option key={n} value={n}>{n} days</option>)}
            </select>
          </label>
          <label>Daily practice
            <select value={minutes} onChange={e => setMinutes(Number(e.target.value))}>
              {[15, 30, 45, 60].map(n => <option key={n} value={n}>{n} minutes</option>)}
            </select>
          </label>
        </div>
        {!plan.length && <p>Topic answers are needed for a revision plan.</p>}
        {plan.map(day => <div className="progress-row progress-day" key={day.date}>
          <div>{day.date}<small>{day.minutes} min</small></div>
          <div><strong>{day.title}</strong><small>{day.task}</small></div>
        </div>)}
      </Card>
      <AttemptHistory attempts={data.attempts} />
    </>
  );
}

export default function Progress() {
  const [filters, setFilters] = useState(initialFilters);
  const [titles, setTitles] = useState([]);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const [days, setDays] = useState(7);
  const [minutes, setMinutes] = useState(30);
  const invalid = filters.end && filters.start > filters.end;
  const query = invalid ? null : filterQuery(filters);

  useEffect(() => {
    if (query === null) return;
    let active = true;
    setResponse(null);
    api('/api/progress' + query)
      .then(data => {
        if (!active) return;
        if (!query) setTitles([...new Set(data.attempts.map(a => a.note_title))].sort());
        setResponse({ query, data });
      })
      .catch(err => { if (active) setResponse({ query, error: err.message }); });
    return () => { active = false; };
  }, [query, retry]);

  return (
    <div className="progress-page">
      <h1>Progress</h1>
      {titles.length > 0 && <Filters {...{ filters, setFilters, titles }} />}
      {invalid ? <ErrorBox>Choose an end date on or after the start date.</ErrorBox>
        : response?.query !== query ? <Loading>Loading progress…</Loading>
        : response.error ? (
          <Card>
            <ErrorBox>{response.error}</ErrorBox>
            <Button onClick={() => setRetry(retry + 1)}>Retry</Button>
          </Card>
        ) : !response.data.attempts.length ? (
          <Card>
            <h2>{query ? 'No matching attempts' : 'No attempts yet'}</h2>
            {query ? <Button onClick={() => setFilters(initialFilters)}>Clear filters</Button>
              : <Link to="/">Choose a note to start a quiz</Link>}
          </Card>
        ) : (
          <Dashboard key={query} data={response.data}
            {...{ filters, query, days, minutes, setDays, setMinutes }} />
        )}
    </div>
  );
}
