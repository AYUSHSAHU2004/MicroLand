# StudyBuddy

StudyBuddy is a small React and Express prototype skeleton for studying from notes.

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
- API route stubs return HTTP 501 with `{ "error": "Not implemented" }`.

## Not done

- Feature logic: note, study-material, quiz, attempt, and progress.
- Real LLM calls are untested until a key is added to `server/.env`.
