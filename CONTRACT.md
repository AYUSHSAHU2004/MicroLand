# CONTRACT (add-only, owner: Ayush)
## Ownership
| # | Name / GitHub | Module | Files |
|---|---|---|---|
| 1 | <name> | Notes Library | pages/NotesLibrary.jsx, routes/notes.js |
| 2 | <name> | Study View | pages/StudyView.jsx, routes/study.js |
| 3 | <name> | Quiz | pages/Quiz.jsx, routes/quiz.js |
| 4 | Ayush | Results | pages/Results.jsx, routes/attempts.js |
| 5 | <name> | Progress | pages/Progress.jsx, routes/progress.js |
pages = client/src/pages, routes = server/routes. Members may also create
files in client/src/features/<module>/ and server/features/<module>/, where
<module> is notes, study, quiz, results or progress.
All other files are shared and owned by Ayush.

## Tables
notes: id, title, subject, content, created_at
study_materials: id, note_id UNIQUE, summary, key_concepts JSON, flashcards JSON, created_at
quizzes: id, note_id, difficulty, type, questions JSON, created_at
attempts: id, quiz_id, note_id, note_title, score, total, time_taken, created_at
attempt_answers: id, attempt_id, question_index, question, options JSON, selected, answer, explanation, topic, is_correct
users: id, google_id UNIQUE, name, email
notes and attempts also have user_id. study_materials and quizzes belong to the user who owns their note.
Deleting a note deletes its study_materials and quizzes. Attempts stay.

## APIs
GET /api/notes -> [{id,title,subject,created_at}]
GET /api/notes/:id -> {id,title,subject,content,created_at}
POST /api/notes {title,subject,content} -> the note
DELETE /api/notes/:id -> {ok:true}
GET /api/study/:noteId -> {summary,key_concepts:[string],flashcards:[{front,back}]} or null
POST /api/study/:noteId -> generates, saves, returns the same shape
POST /api/quiz {noteId,count,difficulty,type} -> {id,note_id,questions:[{index,question,options,topic}]} (never send answers)
POST /api/attempts {quizId,answers:[string|null],timeTaken} -> {attemptId}
GET /api/attempts/:id -> {id,note_id,note_title,score,total,time_taken,created_at,topics:[{topic,correct,total}],answers:[{index,question,options,selected,answer,explanation,topic,is_correct}]}
POST /api/attempts/:id/explain {index} -> {explanation,section_title,section_text}
GET /api/progress -> {attempts:[{id,note_title,score,total,percent,created_at}],topics:[{topic,correct,total,percent,weak}]}
GET /api/auth/google -> redirects to Google
GET /api/auth/google/callback -> sets the cookies, redirects to /
GET /api/auth/me -> {authEnabled,user:{id,name,email} or null,csrfToken}
POST /api/auth/logout -> {ok:true}
Every API except /api/auth/google, its callback and /api/auth/me needs a user: 401 if not logged in.
POST, PUT, PATCH and DELETE need the X-CSRF-Token header: 403 if wrong. api() adds it.
Another user's data -> 404. With AUTH_ENABLED=false there is one local user and no CSRF check.
Any error -> {error:"message"}

## Pages
/ , /study/:noteId , /quiz/:noteId , /results/:attemptId , /progress

## Quiz question (stored in quizzes.questions)
{question, options, answer, explanation, topic, source_quote}

## Shared functions
getNote(id, userId) from db.js -> note or undefined. Pass req.user.id
requireAuth, requireCsrf from middleware/auth.js, applied once in server/index.js. requireAuth sets req.user {id,name,email}
getSections(content) from sections.js -> [{title,text}]
askJSON(prompt, validate) from llm.js -> validated data. validate(data) throws if the data is bad
api(path, options) from client/src/api.js -> JSON, throws Error(message)
Button, Card, Loading, ErrorBox from client/src/components/ui.jsx

## Fixed values
count 5-10. difficulty: easy, medium, hard. type: mcq, true_false.
30 seconds per question. Unanswered = null = wrong. Weak topic: below 60%.
Topic = a section title from the note. If the note has fewer than 2
sections, the AI picks short topic names.

## Change log
2026-12-23: Google login (AUTH_ENABLED in server/.env, default false).
- New table users. New column user_id in notes and attempts. Delete the old local database.
- New APIs under /api/auth. All other APIs need a user, and writes need X-CSRF-Token.
- getNote(id) is now getNote(id, userId). Every query must use req.user.id.
