import { useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import NotesLibrary from './pages/NotesLibrary.jsx';
import StudyView from './pages/StudyView.jsx';
import Quiz from './pages/Quiz.jsx';
import Results from './pages/Results.jsx';
import Progress from './pages/Progress.jsx';

const PROFILE_KEY = 'studybuddy-profile-name';
const DEMO_KEY = 'studybuddy-demo-bad-ai';

function AppShell() {
  const [profileName, setProfileName] = useState(() => localStorage.getItem(PROFILE_KEY) || 'Student');
  const [demoBadAI, setDemoBadAI] = useState(() => localStorage.getItem(DEMO_KEY) === 'true');

  function updateProfile(event) {
    const nextName = event.target.value;
    setProfileName(nextName);
    localStorage.setItem(PROFILE_KEY, nextName);
  }

  function updateDemo(event) {
    const enabled = event.target.checked;
    setDemoBadAI(enabled);
    localStorage.setItem(DEMO_KEY, String(enabled));
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="StudyBuddy home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>StudyBuddy</span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          <Link to="/">Notes</Link>
          <Link to="/progress">Progress</Link>
        </nav>
        <div className="topbar-controls">
          <label className="demo-toggle">
            <input type="checkbox" checked={demoBadAI} onChange={updateDemo} />
            <span>Demo: bad AI output</span>
          </label>
          <label className="profile-field">
            <span className="sr-only">Profile name</span>
            <input value={profileName} onChange={updateProfile} aria-label="Profile name" />
          </label>
        </div>
      </header>
      <main className="page-wrap">
        <Routes>
          <Route path="/" element={<NotesLibrary />} />
          <Route path="/study/:noteId" element={<StudyView />} />
          <Route path="/quiz/:noteId" element={<Quiz />} />
          <Route path="/results/:attemptId" element={<Results />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="*" element={<h1>Not Found</h1>} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return <BrowserRouter><AppShell /></BrowserRouter>;
}
