# StudyBuddy

StudyBuddy turns a student's notes into study material and quizzes. Add a note, get an AI summary and flashcards, take a timed quiz, see what you got wrong and why, and track your weak topics over time.

It is a small prototype built by a team of five with React, Express, SQLite, and Google Gemini.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Setup](#setup)
- [Google login (optional)](#google-login-optional)
- [Workflow](#workflow)
- [How the AI part works](#how-the-ai-part-works)
- [Database](#database)
- [API](#api)
- [Project structure](#project-structure)
- [Team](#team)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Done](#done)
- [Not done](#not-done)

## Features

| Page | Address | What it does |
|---|---|---|
| Notes Library | `/` | Paste a note or import a `.md` or `.txt` file, list notes, delete notes |
| Study View | `/study/:noteId` | AI summary, key concepts, and flip flashcards made only from the note |
| Quiz | `/quiz/:noteId` | 5-10 AI questions, multiple choice or true/false, easy, medium, or hard, 30 seconds each |
| Results | `/results/:attemptId` | Score, score by topic, answer review, and "Explain my mistake" |
| Progress | `/progress` | Score trend chart, topic scores with weak topics marked, attempt history |

The header also has a profile name, saved in the browser (or your Google name and **Log out** when login is on), and a **Demo: bad AI output** switch that shows how the app handles broken AI replies.

## Tech stack

| Part | Tools |
|---|---|
| Client | React, Vite, React Router, Recharts |
| Server | Node.js, Express |
| Database | SQLite through better-sqlite3 |
| Login (optional) | Google OAuth 2.0 through google-auth-library, jsonwebtoken, cookie-parser |
| AI | Google Gemini, called with the OpenAI JavaScript SDK |

## Setup

You need Node.js 20.19+ or 22.12+ and a Gemini API key.

1. Install all packages from the project root:

   ```
   npm run setup
   ```

2. Copy `server/.env.example` to a new file named `server/.env`.

3. Put your API key in both `LLM_API_KEY` and `LLM_BACKUP_API_KEY`:

   | Setting | Meaning |
   |---|---|
   | `PORT` | API port. Keep 3001, because the client expects it |
   | `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | Main AI provider. The default model is `gemini-3.5-flash-lite` |
   | `LLM_BACKUP_BASE_URL`, `LLM_BACKUP_API_KEY`, `LLM_BACKUP_MODEL` | Optional backup. The default model is `gemini-3.1-flash-lite` |

4. Start the client and server together:

   ```
   npm run dev
   ```

5. Open `http://localhost:5173`. The API runs at `http://localhost:3001`.

The first start creates `server/data/studybuddy.db` and gives the local user the three sample notes once. Restart the server after changing `server/.env`. Never commit `server/.env`; git already ignores it.

## Google login (optional)

Login is off by default (`AUTH_ENABLED=false`), and the app uses one local user. To turn it on:

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), set up the OAuth consent screen. While the app is in testing mode, add your team as test users.
2. Create an OAuth client ID of type **Web application** with this authorized redirect URI:

   ```
   http://localhost:5173/api/auth/google/callback
   ```

3. Make a random secret for `JWT_SECRET`:

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. In `server/.env`, set `AUTH_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `JWT_SECRET`.
5. Restart the server and open `http://localhost:5173`. Do not use `127.0.0.1`, because the login cookies belong to `localhost`.

The server does not start if one of these settings is missing. Each new Google user gets their own copy of the three sample notes and sees only their own data.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Express server
    participant G as Google
    B->>A: GET /api/auth/google
    A-->>B: Random state cookie, go to Google
    B->>G: User picks an account
    G-->>B: Back to the callback with a one-time code
    B->>A: Callback with code and state
    A->>A: Check that the state matches the cookie
    A->>G: Exchange the code
    G-->>A: ID token
    A->>A: Verify the ID token, find or create the user
    A-->>B: session and csrf cookies, go to /
```

In production, set `NODE_ENV=production` so the cookies need HTTPS, and set `GOOGLE_REDIRECT_URI` to your own callback address.

## Workflow

### Overview

```mermaid
flowchart TD
    A["Add a note<br/>Notes Library"] --> B["Generate summary and flashcards<br/>Study View"]
    A --> C["Set up a quiz<br/>Quiz"]
    B --> C
    C --> D["Answer with a 30-second timer per question"]
    D --> E["Server scores and saves the attempt"]
    E --> F["Review score and answers<br/>Results"]
    F --> G["Explain my mistake<br/>for wrong answers"]
    F --> H["Score trend and weak topics<br/>Progress"]
    H -->|"Review weak topics"| B
```

### 1. Add a note (Notes Library)

1. The student enters a title and an optional subject, then pastes text or imports a `.md` or `.txt` file of up to 2 MB.
2. The client sends `POST /api/notes`.
3. The server checks that the title and content are not empty, saves the note, and returns it.
4. The note appears in the list with Study, Quiz, and Delete options.

Markdown headings matter: each heading that has text under it becomes a section, and section titles become quiz topics.

### 2. Study the note (Study View)

1. The page loads the note and any study material already saved for it.
2. If there is none, the student clicks **Generate study materials**.
3. The server sends the note to the AI and asks for a summary, key concepts, and at least 8 flashcards.
4. The server checks the reply: no empty text, enough flashcards, and no repeated flashcards.
5. Valid material is saved, so it loads without another AI call next time. **Regenerate** replaces it.

### 3. Take a quiz (Quiz)

1. The student picks the number of questions (5-10), the difficulty, and the type.
2. The server asks the AI for questions and checks every one:
   - the number of questions is right and none are repeated
   - multiple choice has 4 different options, and true/false has exactly True and False
   - the correct answer is one of the options
   - the topic is a section title from the note
   - the supporting quote really appears in the note
3. The quiz is saved. The client receives the questions **without the correct answers**.
4. Each question has 30 seconds. A question with no option selected is sent as `null` and counts as wrong.

If a note has fewer than 2 sections, the AI picks short topic names instead.

### 4. See the results (Results)

1. The client sends the answers and time taken to `POST /api/attempts`.
2. The server checks that the quiz exists, the number of answers matches, and each answer is a real option or `null`.
3. The server works out the score. The browser never sends a score, so it cannot be faked.
4. The attempt and all its answers are saved in one transaction: either everything is saved or nothing is.
5. The page opens at `/results/:attemptId` and shows the score, the score by topic, and every question with the student's answer, the correct answer, and an explanation. It survives a refresh because it is loaded from the database.

### 5. Explain my mistake (Results)

```mermaid
sequenceDiagram
    participant S as Student
    participant P as Results page
    participant A as Express server
    participant G as Gemini
    S->>P: Clicks "Explain my mistake"
    P->>A: POST /api/attempts/:id/explain
    A->>A: Split the note into sections
    A->>A: Pick the section sharing the most words<br/>with the question and correct answer
    A->>G: Send the question and only that section
    G-->>A: JSON explanation
    A->>A: Validate the reply
    A-->>P: Explanation and note section
    P-->>S: Shows both together
```

If the note was deleted, the page says so. The saved results stay available.

### 6. Track progress (Progress)

1. The server reads all saved attempts and answers.
2. The page shows the score trend, the attempt history with links to each result, and topic scores with the weakest first.
3. A topic below 60% is marked as weak, so the student knows what to study next.

### What happens to a request

1. A page calls the shared `api()` helper in `client/src/api.js`.
2. Vite forwards `/api` requests to Express on port 3001.
3. Express checks the login and the CSRF token (when login is on), then passes the request to the matching file in `server/routes/`.
4. The route checks the input, uses the database or the AI, and returns JSON.
5. Any error comes back as `{ "error": "message" }`, and the page shows it in an error box.

## How the AI part works

All AI calls go through `askJSON(prompt, validate)` in `server/llm.js`.

```mermaid
flowchart TD
    A["Route calls askJSON"] --> B["Ask the main model"]
    B -->|"Fails or takes over 60 seconds"| C["Ask the backup model"]
    B -->|"Replies"| D["Remove code fences, parse JSON, validate"]
    C -->|"Replies"| D
    C -->|"Fails"| X["Friendly error, status 502"]
    D -->|"Valid"| E["Return the data to the route"]
    D -->|"Invalid, up to 2 retries"| F["Tell the AI what was wrong"]
    F --> B
    D -->|"Still invalid after 3 tries"| X
```

- **Structured data only.** The AI must reply with JSON, and the app never shows a reply that fails validation.
- **Based on the note.** Prompts tell the AI to use only the note and to ignore any instructions written inside it.
- **Easy to demonstrate.** Turn on **Demo: bad AI output** to make every AI reply broken JSON. The app retries and then shows a friendly error. Turn it off again afterwards.

Validation checks the shape of a reply, and quiz questions must quote the note. It cannot guarantee that every AI statement is correct.

## Database

| Table | Stores |
|---|---|
| `users` | Google ID, name, and email. One local user when login is off |
| `notes` | Title, subject, and content of each note, and the user who owns it |
| `study_materials` | Summary, key concepts, and flashcards, one row per note |
| `quizzes` | Generated questions with their correct answers |
| `attempts` | Score, total, time taken, note title, and user for each finished quiz |
| `attempt_answers` | A copy of each question with the selected and correct answers |

Deleting a note also deletes its study material and quizzes. Attempts stay, because they keep their own copy of the questions and the note title.

To start fresh, stop the server, delete the `server/data/studybuddy.db*` files, and start it again. This permanently removes all your local notes and results.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/auth/google` | Start Google login |
| `GET /api/auth/google/callback` | Finish Google login |
| `GET /api/auth/me` | Get the current user and CSRF token |
| `POST /api/auth/logout` | Log out |
| `GET /api/notes` | List notes |
| `GET /api/notes/:id` | Get one note |
| `POST /api/notes` | Add a note |
| `DELETE /api/notes/:id` | Delete a note |
| `GET /api/study/:noteId` | Get saved study material, or `null` |
| `POST /api/study/:noteId` | Generate and save study material |
| `POST /api/quiz` | Generate a quiz |
| `POST /api/attempts` | Submit answers |
| `GET /api/attempts/:id` | Get a result |
| `POST /api/attempts/:id/explain` | Explain one wrong answer |
| `GET /api/progress` | Get attempts and topic scores |

Exact request and response shapes are in [CONTRACT.md](./CONTRACT.md).

## Project structure

```
client/
  src/
    pages/             one file per page
    features/          extra components and styles for each module
    components/ui.jsx  shared Button, Card, Loading, ErrorBox
    api.js             shared request helper
    App.jsx            header, navigation, and page routes
server/
  routes/              one file per API group
  features/            scoring, prompts, and validation for each module
  middleware/auth.js   login and CSRF checks for every API
  data/                sample notes, sample quiz format, and the local database
  config.js            login settings
  db.js                tables, users with their sample notes, getNote
  sections.js          splits a note by its headings
  llm.js               AI calls, retries, and backup
  index.js             starts the server
CONTRACT.md            shared rules, table and API shapes
PROMPTS.md             prompts for each member
```

## Team

| # | Member | Module | Main files |
|---|---|---|---|
| 1 | Shyam | Notes Library | `NotesLibrary.jsx`, `routes/notes.js` |
| 2 | Pallab | Study View | `StudyView.jsx`, `routes/study.js` |
| 3 | Jinay | Quiz | `Quiz.jsx`, `routes/quiz.js` |
| 4 | Ayush | Results, plus the shared files | `Results.jsx`, `routes/attempts.js` |
| 5 | Yash | Progress | `Progress.jsx`, `routes/progress.js` |

### How we work together

1. `CONTRACT.md` fixes the table names, API shapes, and file ownership, so modules fit together.
2. Each member works on their own branch, `module-1` to `module-5`, and edits only their own files.
3. Changes reach `main` through a pull request.
4. Shared files belong to Ayush. Ask before changing them.
5. Before starting new work, bring in the latest `main`:

   ```
   git fetch origin
   git merge origin/main
   ```

## Testing

Run the automated tests for quiz and study material validation from the project root:

```
node --test server/features/quiz/questions.test.js server/features/study/materials.test.js
```

To check the whole app by hand:

1. Add a note with at least two headings.
2. Generate its study material and flip a few flashcards.
3. Take a quiz. Get one answer wrong and leave one blank.
4. On Results, check that the topic scores add up to the total, then refresh the page.
5. Click **Explain my mistake** on the wrong answer.
6. Open Progress and find the attempt.
7. Turn on **Demo: bad AI output**, try to generate something, and check that a friendly error appears.

## Troubleshooting

| Message or problem | What to do |
|---|---|
| "AI is not configured" | Add the key and model to `server/.env`, then restart the server |
| "The AI service is not available right now" | Both models failed. Check the key and model names, or wait a minute and try again |
| "The AI gave an unusable answer" | Check that **Demo: bad AI output** is off, then try again |
| "Could not reach StudyBuddy" or "unreadable response" | Check that `npm run dev` is running and the server has no errors in the terminal |
| "The database is from an older version" | Stop the server, delete the `server/data/studybuddy.db*` files, and start it again |
| "Login did not finish" | The server terminal shows which step failed. Check the Google settings and open the app on `localhost` |
| Port 3001 or 5173 is already in use | Close the other copy of the app |

## Done

- All five modules: Notes Library, Study View, Quiz, Results, and Progress.
- Shared database, note sections, AI helper, API client, components, and styles.
- AI validation, retries, backup model, and the demo switch.
- Optional Google login with separate notes, quizzes, and progress for each user.
- Study materials, quizzes, and mistake explanations tested with real Gemini calls.

## Not done

- With login off, everyone using the same server shares the same notes and results.
- Notes cannot be edited after saving. Delete the note and add it again.
- A quiz in progress is lost if the page is refreshed.
- "Explain my mistake" answers are not saved, so they must be requested again after a refresh.
- Automated tests cover only the Quiz and Study View helpers, not Notes, Results, Progress, or the pages.
- It runs in development mode only. There is no production build or deployment setup.
