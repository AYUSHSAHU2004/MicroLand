import { Card, ErrorBox } from '../components/ui.jsx';

export default function Login() {
  const failed = new URLSearchParams(window.location.search).get('login') === 'failed';
  return (
    <main className="page-wrap">
      <Card className="login-card">
        <h1>StudyBuddy</h1>
        <p>Log in to see your notes, quizzes and progress.</p>
        {failed && <ErrorBox>Login did not finish. Please try again.</ErrorBox>}
        <a className="button" href="/api/auth/google">Continue with Google</a>
      </Card>
    </main>
  );
}
