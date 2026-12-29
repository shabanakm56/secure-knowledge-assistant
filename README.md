# Secure Knowledge Assistant

An AI assistant that answers questions from an organisation's documents, using
only the documents each person is allowed to read. The demo uses made-up college
policies.

**Live demo:** https://secure-knowledge-assistant.onrender.com

The demo runs on a free server that sleeps when nobody is using it, so the first
load can take about a minute. To try it, create an account with any made-up
email. New accounts are students with no department.

## Same question, different answer

| Who asks "When are staff salaries paid?" | Answer |
|---|---|
| Student | I don't know. I couldn't find this in the documents you can access. |
| Staff | On the last working day of each month. (Source: Salary policy) |

When someone asks a question, the database leaves out restricted text before the
AI writes an answer, so a clever question can't reveal it. Each document is sent
to Gemini once, at upload, to make it searchable.

## Features

- Register and log in, with hashed passwords and a limit on wrong attempts
- Access by role (student, staff, admin) and by department
- Admins add PDF or TXT documents, choose who can read them, and delete them
- Admins set each person's role and department, reset forgotten passwords and
  delete users on the User management page
- People can change their password or delete their account. A password change or
  reset ends older logins
- Answers show the document they came from, and people can open it to check
- Says "I don't know" when the answer isn't in the documents
- Daily question limit per user, and automatic retry when the AI service is busy

## How it works

1. An uploaded document is split into chunks, and each chunk gets an embedding.
2. When someone asks a question, PostgreSQL searches only the chunks their role
   and department allow. That rule lives in one file, `backend/app/access.py`.
3. The closest chunks are sent to Gemini, which writes a short answer.
4. The app shows the answer with its source.

## Built with

- **Backend:** Python, FastAPI
- **Database:** PostgreSQL with pgvector, hosted on Neon
- **AI:** Gemini API for embeddings and answers
- **Front end:** React, Vite
- **Testing and deployment:** pytest, Docker, Render

## Testing

- **53 automated tests** cover login, passwords, roles, departments, document
  access, uploads and deletes. They also check that a
  question never sends restricted text to the AI.
- **Accuracy test (version 1):** 50 out of 50 questions correct, with a typical answer time
  of 3.8 seconds. This included 12 questions the app should refuse. It is a small
  test on six short documents, so a larger collection would need a harder one.

The questions and results are in `backend/evals`.

## Run it yourself

You need Python 3.13, Node.js 24, a PostgreSQL database with pgvector, and a
Gemini API key.

1. Run `backend/schema.sql` in your database.
2. Copy `backend/.env.example` to `backend/.env` and add your own values.
3. Start the backend:

   ```
   cd backend
   pip install -r requirements.txt
   fastapi dev app/main.py
   ```

4. Start the front end in a second terminal, then open http://localhost:5173:

   ```
   cd frontend
   npm install
   npm run dev
   ```

New accounts are students. To make the first admin, change the `role` of your
account to `admin` in the `users` table. After that, use the User management page.

To change the list of departments, edit `DEPARTMENTS` in `backend/app/access.py`.
If your database is from version 1, run `backend/upgrade_v2.sql` once.

Run the tests from the `backend` folder with `python -m pytest`.

## Before real use

This is a portfolio demo. A real organisation would also need:

- Email confirmation, or the organisation's own login
- An approved list of people who can join
- Password reset by email. An admin does it for now
- A record of who changed people and documents
- A paid AI plan with suitable privacy terms

## Future expansion

1. **Ready for a real organisation:** Google or Microsoft login, password reset by
   email, an approved user list and an activity record
2. **More useful every day:** editing documents in the app, Word files and scanned
   PDFs, follow-up questions and more languages
3. **Larger organisations:** department coordinators, several organisations with
   separate data, Teams and Slack, and search built for thousands of documents
