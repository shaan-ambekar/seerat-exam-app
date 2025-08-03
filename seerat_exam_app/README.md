# Seerat‑un‑Nabi Quiz Application

This project contains a simple example of a secure mobile quiz application designed to conduct a **Seerat‑un‑Nabi** exam.  The goal is to provide an easy way to administer multiple‑choice tests on a mobile device with features to discourage cheating and to give instant results.

## Features

* **Cross‑platform mobile app (React Native/Expo)** – participants can take the exam on Android or iOS with a premium look and feel.
* **Login by roll number** – each participant enters a unique identifier to start the test.
* **75 questions / 2‑hour timer** – the exam loads a predefined set of questions and starts a countdown (sample questions are included; you can extend to 75).
* **Free navigation** – examinees can move forward or backward through the questions at any time.  A navigation bar shows which questions have been answered and which remain unanswered.
* **Auto‑scoring** – after submission or when time runs out, the server calculates the score and returns it instantly.
* **Admin endpoints** – the backend exposes protected endpoints for administrators to view results and monitor active sessions.
* **Designed for kiosk mode** – on Android the app can be used with **Lock Task Mode** (kiosk mode) to prevent students from exiting the exam app.  On iOS you can use **Guided Access** or **Single App Mode**.  These settings are outside the scope of this repo but are discussed in the main report.

## Deployment options

The sample backend included in this repository stores everything in memory.  For a production deployment you will want a real database and authentication.  Two common approaches are:

1. **Host the Node/Express server on a cloud provider** – run `server.js` on a service like Heroku, Railway, Render or Vercel, using a database (Postgres or MongoDB) for storing questions and results.  You will need to create a DB, set environment variables and deploy the code.  The mobile app’s `BASE_URL` should point to the deployed API endpoint.

2. **Use Supabase as the backend** – Supabase provides a fully managed Postgres database with row‑level security and a serverless function platform.  You can build the API on top of Supabase using either the provided `server_supabase.js` file or Supabase Edge Functions.  The following section explains how to set up the Supabase version.

### Using Supabase

If you already have a Supabase account (a login), you can create a new project and configure it to store questions and exam results.  Supabase gives you a Postgres database and provides automatically generated APIs, real‑time updates and authentication【709825206216618†L125-L134】.  Follow these steps:

1. **Create a new project.**  In the Supabase dashboard, click **New Project** and select a name and password.  When the project is ready, go to **Project Settings → API** and note the *Project URL* and *anon/service role keys*.  According to the documentation, these keys are used to access your project via the API【709825206216618†L178-L188】.

2. **Define tables.**  Use the *Table Editor* to create a `questions` table with the following columns:

   | Column        | Type    | Notes                            |
   |--------------|---------|-----------------------------------|
   | id           | text    | Primary key (unique question ID)  |
   | question     | text    | The question text                 |
   | option1      | text    | The first option                  |
   | option2      | text    | The second option                 |
   | option3      | text    | The third option                  |
   | option4      | text    | The fourth option                 |
   | correct      | text    | The correct option (e.g. "option2") |

   Create a `results` table:

   | Column        | Type        | Notes                                        |
   |--------------|-------------|-----------------------------------------------|
   | id           | uuid        | Primary key, default `uuid_generate_v4()`     |
   | roll_number  | text        | Participant’s roll number                     |
   | score        | integer     | Number of correct answers                    |
   | total        | integer     | Total number of questions                    |
   | submitted_at | timestamp   | Timestamp when answers were submitted         |

   Optionally, create a `participants` table with valid roll numbers to restrict who can log in.

3. **Set row‑level security (RLS).**  Supabase uses Postgres row‑level security to control who can read or write data.  For the exam application you might allow anonymous (unauthenticated) users to read questions and insert their results.  In the *Authentication → Policies* tab create RLS policies:

   - For the `questions` table, enable RLS and add a policy: “Allow read access to all” with a check expression of `true`.  This lets anyone fetch the questions.  You should not return the `correct` column to the client; the server will evaluate answers.
   - For the `results` table, enable RLS and add a policy: “Allow insert access to all” with a check expression of `true`.  This lets anonymous users submit their exam results.

   You can define more restrictive policies (e.g. require a valid `participants` entry) if desired.

4. **Populate questions.**  Insert your 75 exam questions into the `questions` table.  Each row should include `id`, `question`, `option1`–`option4`, and the `correct` option.

5. **Run the Supabase backend.**  The `backend/server_supabase.js` file is an Express server that uses the Supabase client library to fetch questions and insert results.  To use it:

   - Install dependencies:

     ```sh
     cd seerat_exam_app/backend
     npm install
     ```

   - Set environment variables in a `.env` file or the hosting platform: `SUPABASE_URL=<your project URL>` and `SUPABASE_SERVICE_ROLE_KEY=<your service_role key>`.  The service role key is sensitive and should stay on the server only.

   - Optionally set `ADMIN_KEY=<your secret>` to protect admin endpoints.

   - Start the server:

     ```sh
     node server_supabase.js
     ```

   The server will connect to Supabase, read questions, and write results.  The API endpoints remain the same as described earlier (`/api/login`, `/api/questions`, `/api/submit`, etc.), but data is stored in your Supabase tables instead of memory.

6. **Deploy.**  Deploy the Node server on a hosting provider (Render, Railway, etc.) or create a Supabase *Edge Function* implementing the same logic.  For an Edge Function you can port the code in `server_supabase.js` into the function file and use the `@supabase/supabase-js` client with `process.env.SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to access the database.  Then set the mobile app’s `BASE_URL` to the deployed endpoint.

7. **Configure the mobile app.**  Edit `BASE_URL` in `mobile/App.js` to point to your deployed API (`https://your-backend-host/api`).  Rebuild or redeploy the mobile app as needed.  When participants log in, the app will fetch questions from Supabase and record their results.

This approach leverages Supabase’s managed database and RLS policies for security【709825206216618†L125-L134】 while still using a simple Node/Express server to run the quiz logic.

## Structure

```
seerat_exam_app/
├── backend/        # Node.js/Express API server
│   ├── package.json
│   ├── server.js
│   └── questions.json
└── mobile/         # React Native/Expo client
    ├── package.json
    └── App.js
```

### Backend

The backend uses **Express** and keeps session data in memory.  In production you should replace the in‑memory stores with a database and add proper authentication.

**Start the backend:**

```
cd backend
npm install
npm start
```

The server listens on `http://localhost:3000`.  Endpoints:

* `POST /api/login` – `{ rollNumber }` → `{ token }`
* `GET  /api/questions` – authenticated, returns the list of questions without answers
* `POST /api/submit` – authenticated, `{ answers }` → `{ rollNumber, score, total, submittedAt }`
* `GET  /api/admin/results?key=<adminKey>` – returns all results (admin only)
* `GET  /api/admin/sessions?key=<adminKey>` – returns active sessions (admin only)

You can set `ADMIN_KEY` in your environment to protect the admin endpoints.  The default value is `secret`.

Questions are stored in `questions.json`.  To expand to 75 questions, add additional objects with fields `id`, `question`, `options` (array of 4 options) and `correct` (the correct option text).

### Mobile

The mobile app is built with **React Native** using the Expo SDK.  It demonstrates a clean UI with dark‑themed components.  Participants log in with their roll number, answer multiple choice questions, track their progress, and see their score when they submit.

**Run the mobile app:**

```
cd mobile
npm install
npm start
```

Expo will start a local development server.  You can scan the QR code with the Expo Go app on your phone or use an emulator.  **Important:** If you’re running the backend on your development machine and testing on a physical device, change the `BASE_URL` constant in `mobile/App.js` to your computer’s IP address (e.g. `http://192.168.1.100:3000/api`).

### Kiosk/Exam security

This code does not by itself prevent participants from switching to other apps during the exam; however, modern mobile operating systems provide kiosk modes that lock the device to a single app.  On Android, **Lock Task Mode** (also called kiosk mode) hides notifications and prevents users from leaving the selected app.  According to Google’s documentation, when a device runs in lock task mode, “device users typically can’t see notifications, access non‑allowlisted apps, or return to the home screen”【118238498262813†L399-L404】.  Only apps allow‑listed by a device policy controller can run when the system is in lock task mode【118238498262813†L399-L414】.  You can integrate the exam app into a device policy controller to enforce lock task mode for the duration of the test.  Similarly, on iOS you can use **Guided Access** or **Single App Mode** to keep examinees in the exam app.

For additional protection in remote settings, professional proctoring solutions monitor the test‑taker’s screen, webcam and audio to detect suspicious activity.  For example, the Testpress proctoring platform explains that online proctoring uses technology to verify the identity of test‑takers and monitor their activity during the exam, detecting unauthorized materials or collaboration【776213669302360†L40-L58】.  Advanced systems can detect multiple persons in the camera feed, monitor if a user leaves the screen, and flag suspicious gaze patterns【776213669302360†L74-L103】.  Integrating such capabilities is beyond the scope of this basic implementation but can be considered for high‑stakes exams.

## Extending

This repository provides a foundation.  To prepare for real‑world use, you should:

* Replace the in‑memory stores with a database to persist sessions and results.
* Secure API endpoints using proper authentication (e.g. JWT tokens) and HTTPS.
* Build an admin dashboard (web‑based or inside the app) to view question statistics and manage exams.
* Add proctoring features or integrate with third‑party APIs for identity verification and cheat detection if necessary.
* Use Android **Lock Task Mode** or iOS **Guided Access** to prevent participants from leaving the exam app.

## License

This project is provided as an educational example and carries no warranty.  Feel free to adapt it to your needs.