// Kept in memory only, so it is gone when the page closes. loadSession() fetches it again.
let csrfToken = null;
let onLoggedOut = () => {};

// App.jsx uses this to show the login page when any request gets a 401.
export function setLoggedOutHandler(handler) {
  onLoggedOut = handler;
}

export async function loadSession() {
  const session = await api('/api/auth/me');
  csrfToken = session.csrfToken;
  return session;
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrfToken) headers.set('X-CSRF-Token', csrfToken);
  headers.set('x-demo-bad-ai', localStorage.getItem('studybuddy-demo-bad-ai') === 'true' ? 'true' : 'false');

  let response;
  try {
    response = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('Could not reach StudyBuddy. Check that the server is running.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an unreadable response.');
  }

  if (response.status === 401) {
    csrfToken = null;
    onLoggedOut();
  }
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status}).`);
  return data;
}
