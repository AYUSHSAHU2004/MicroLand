# StudyBuddy

StudyBuddy is a small React and Express prototype for studying from notes.

## Setup

1. Install Node.js 20.19+ or 22.12+.
2. Run `npm run setup` at the project root.
3. Copy `server/.env.example` to `server/.env` and set an LLM provider key and model.
4. Run `npm run dev`. Vite is at `http://localhost:5173` and the API is at `http://localhost:3001`.

The first server start creates `server/data/studybuddy.db` and imports the three notes in `server/data/` once. Markdown, text, and JSON notes are supported. JSON can be one note object, an array of note objects, or `{ "notes": [...] }`; each note has `title`, optional `subject`, and `content` (or `text`). The sample quiz stays as a data file.

## Team ownership

See [CONTRACT.md](./CONTRACT.md) for the module ownership table and API shapes.

| # | Member | Module |
|---|---|---|
| 1 | `<name>` | Notes Library |
| 2 | `<name>` | Study View |
| 3 | `<name>` | Quiz |
| 4 | Ayush | Results |
| 5 | `<name>` | Progress |

## LLM provider and model

The server uses the OpenAI JavaScript SDK with an OpenAI-compatible endpoint. Default: Google Gemini, `gemini-3.5-flash-lite`, with `gemini-3.1-flash-lite` as the backup. Set `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` in `server/.env`. An optional backup can be set with `LLM_BACKUP_BASE_URL`, `LLM_BACKUP_API_KEY`, and `LLM_BACKUP_MODEL`. Calls time out after 60 seconds. The header switch **Demo: bad AI output** sends a request flag that makes the shared LLM helper exercise its invalid-JSON retry and error path.

## Done

- React, React Router, Recharts, Vite, Express, SQLite, dotenv, CORS, and OpenAI SDK project setup.
- Shared SQLite schema with foreign key behavior and first-run note import.
- Markdown section helper, JSON LLM helper, API client, reusable UI components, and basic styles.
- Connected page routes, navigation, profile name storage, and demo error switch.
- The three notes and sample quiz are in `server/data/`.
- Notes Library: add notes by pasting text or importing a `.md` or `.txt` file, list them, and delete them.
- Study View: AI summary, key concepts, and flashcards, saved for each note, with a regenerate option.
- Quiz: 5-10 AI questions, multiple choice or true/false, three difficulty levels, and a 30-second timer per question.
- Results: server-side scoring, score by topic, answer review, and "Explain my mistake" using the matching note section.
- Progress: score trend chart, attempt history, and weak topics (below 60%).
- AI replies are validated before they are shown. Study materials, quizzes, and mistake explanations have been tested with real Gemini calls.

## Not done

- No user accounts. The profile name is only a label, and everyone using the same server shares the same notes and results.
- Notes cannot be edited after saving. Delete the note and add it again.
- A quiz in progress is lost if the page is refreshed.
- "Explain my mistake" answers are not saved, so they must be requested again after a refresh.
- Automated tests cover only the Quiz and Study View helpers, not Notes, Results, Progress, or the pages.
- It runs in development mode only. There is no production build or deployment setup.
