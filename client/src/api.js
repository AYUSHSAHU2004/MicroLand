export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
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

  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status}).`);
  return data;
}
