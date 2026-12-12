# SmartMate – AI Personal Assistant: Project Documentation

**Prepared by:** [Your name] · [College / Organisation] · December 2026

---

## 1. Project Proposal

- **Title:** SmartMate – AI Personal Assistant
- **Summary:** SmartMate is a beginner-friendly web application that lets a user type requests in plain language. An AI model understands each request and either replies directly or calls a tool, such as the task creator or calculator.
- **Objectives:**
  - Answer user questions.
  - Create daily task lists.
  - Summarize long text.
  - Generate study plans.
  - Perform simple actions based on user instructions.
- **Target users:** Students, working professionals, and anyone who wants help organising a day.
- **In scope:** A text chat interface, the five features above, a task tool, a calculator tool, in-memory storage for v1, and optional persistent storage/sign-in with Firebase.
- **Out of scope:** Voice input, native mobile apps, calendar or email integration, and file uploads.
- **Expected outcome:** A deployed web app, its source code, automated tests, and this documentation.

---

## 2. Problem Statement

Students and professionals often use separate apps to search for answers, keep to-do lists, shorten reading material, and plan study time. Switching between them takes time, and most task apps expect the user to organise everything manually.

- **Problem:** There is no single, simple place where a beginner user can describe what they need in everyday language and get a usable result.
- **Proposed solution:** One chat screen where the user types a request such as *"Create a study plan for tomorrow"*. SmartMate works out the intent and returns an answer, a summary, a plan, or a saved task list.
- **Success criteria:**
  - Each of the five features works from the chat screen.
  - A typical reply appears within 10 seconds.
  - A first-time user can create a task without instructions.

---

## 3. Software Requirements Specification (SRS)

### 3.1 Functional Requirements

| ID | Requirement | Priority | Notes |
| --- | --- | --- | --- |
| FR-01 | The user can send a text message and receive a reply. | High | Enforces non-empty input up to 10,000 characters. |
| FR-02 | The system answers general questions. | High | Handled directly by the AI model. |
| FR-03 | The system creates a daily task list from an instruction. | High | Assistant invokes `create_task` (one or more calls per turn) and updates the task panel. |
| FR-04 | The system summarizes pasted text of up to 10,000 characters. | High | Inputs over 10,000 characters return a clear validation message. |
| FR-05 | The system generates a study plan from a topic, date, and available hours. | High | Returns a time-boxed plan in the chat reply. |
| FR-06 | The system performs calculations using a calculator tool. | Medium | Uses the `calculator` tool (`mathjs`) rather than model mental math. |
| FR-07 | The user can view, add, complete, and delete tasks. | Medium | Managed via the task panel (`GET/POST/PATCH/DELETE /api/tasks`). |
| FR-08 | The system keeps recent messages as context for follow-up questions. | Medium | Client sends recent conversation history (capped to control token cost). |
| FR-09 | The user can sign in and keep tasks and chat history (Firebase). | Optional | Disabled in v1 in-memory mode; enabled with Firebase Auth + Firestore. |

### 3.2 Non-Functional Requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-01 | Performance | 90% of replies arrive within 10 seconds. |
| NFR-02 | Security | The OpenAI key stays on the server and is never sent to the browser. |
| NFR-03 | Security | Requests are limited to 20 per minute per IP address across `/api/*` routes (with `/api/health` exempt). |
| NFR-04 | Usability | The layout works on screens 360 px wide and above with no horizontal scrolling. |
| NFR-05 | Reliability | API failures show a clear, user-friendly message and a retry option. |
| NFR-06 | Maintainability | TypeScript is used in the frontend, and each agent tool lives in its own module. |
| NFR-07 | Privacy | Users are clearly informed in the UI that messages are sent to OpenAI for processing. |

### 3.3 Requirements to Run

- Node.js (current LTS release) and npm
- A modern web browser
- Internet access
- An OpenAI API key with billing enabled

### 3.4 Assumptions and Constraints

- AI replies can be wrong, so users should verify important information.
- API usage is charged by the amount of text processed (tokens), so a spending limit should be configured on the OpenAI account and conversation history length should be bounded.

---

## 4. Project Architecture

```text
User
  |
  v
React + TypeScript (chat UI, task panel)
  |  HTTPS / JSON
  v
Node.js + Express (validation, rate limit, agent loop)
  |                 |                    |
  v                 v                    v
OpenAI API     Local tools          Storage layer
               - calculator         - In-memory store (v1 default)
               - create_task        - Firebase Auth + Firestore (optional)
```

### How the Agent Works

1. The user sends a message from the chat UI.
2. The backend validates the payload (`message` and recent `history`) and forwards it to the OpenAI model along with the system prompt and tool definitions.
3. The model either writes a direct reply or requests one or more tool calls (for example, calling `create_task` three times in one round to build a task list).
4. If tool calls are requested, the backend validates the tool arguments, executes each tool module, and returns the tool outputs to the model.
5. Once tool calls finish, the model writes the final answer, and the backend returns the reply (plus any tool metadata / newly created tasks) to the frontend.
6. The backend allows at most **5 tool rounds per message** to prevent endless loops.

### Suggested Folder Structure

```text
smartmate/
  docs/
    PROJECT_DOCUMENTATION.md
  client/
    src/
      components/
      pages/
      api.ts
  server/
    src/
      routes/
      agent/
      tools/
      db/
      index.ts
    .env
```

---

## 5. Technology Stack

| Layer / Role | Technology | Purpose |
| --- | --- | --- |
| Frontend | React + TypeScript (Vite) | Chat interface and task panel |
| Styling | Tailwind CSS | Responsive layout (360 px and above) |
| Backend | Node.js + Express | REST API, validation, rate limiting, and agent loop |
| AI | OpenAI API (Responses API) | Natural-language understanding, generation, and tool calling |
| Validation & Safety | `zod`, `express-rate-limit`, `cors`, `dotenv` | Request/tool schema validation, rate limiting, CORS, and environment config |
| Math Engine | `mathjs` | Safe evaluation for the `calculator` tool |
| Storage (v1) | Server in-memory store | Zero-setup local task storage (resets on server restart) |
| Database & Auth (optional) | Firebase Firestore & Firebase Authentication | Persistent tasks, chat history, and user accounts |
| Testing | Vitest, Supertest | Unit tests (tools, validation) and API integration tests |
| Version Control | Git and GitHub | Source code management |
| Deployment | Vercel (frontend), Render (backend) | Cloud hosting |

> **Model Note:** The suggested model is `gpt-6-luna`. Keep the model name in the `OPENAI_MODEL` environment variable and verify OpenAI's current model catalog and pricing pages before building, as model IDs change frequently.

> **Calculator Safety Note:** Validate `expression` length (e.g., max 200 characters) and restrict `mathjs` evaluation to safe arithmetic/scientific expressions so malformed or overly expensive expressions return a clean error rather than blocking the event loop.

---

## 6. API Documentation

**Base URL (development):** `http://localhost:5000/api`

### 6.1 Configuration

Store server secrets in `server/.env` and add `.env` to `.gitignore`.

```env
# Required
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-6-luna
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

# Optional: enable Firebase Auth & Firestore (FR-09)
ENABLE_FIREBASE=false
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

If Firebase is enabled on the frontend, store public Firebase config in `client/.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`).

### 6.2 Endpoints

| Method | Endpoint | Purpose | Auth Required (when Firebase enabled) |
| --- | --- | --- | --- |
| `GET` | `/health` | Check that the server is running | No (also exempt from rate limit) |
| `POST` | `/chat` | Send a message to the assistant | Yes (`Bearer <token>`) |
| `GET` | `/tasks` | List all tasks for the current user/session | Yes (`Bearer <token>`) |
| `POST` | `/tasks` | Add a task | Yes (`Bearer <token>`) |
| `PATCH` | `/tasks/:id` | Update a task (`title`, `dueDate`, or `done`) | Yes (`Bearer <token>`) |
| `DELETE` | `/tasks/:id` | Delete a task | Yes (`Bearer <token>`) |
| `GET` | `/chats` *(optional, FR-09)* | List saved chats when Firebase is enabled | Yes (`Bearer <token>`) |
| `GET` | `/chats/:id/messages` *(optional, FR-09)* | Load saved messages for a chat | Yes (`Bearer <token>`) |

- **v1 (In-memory mode):** Authentication is disabled; all requests share the local session store.
- **Firebase mode (`ENABLE_FIREBASE=true`):** All endpoints except `GET /health` require `Authorization: Bearer <Firebase ID token>`.

### 6.3 Example: `GET /health`

**Response (`200 OK`):**

```json
{
  "status": "ok"
}
```

### 6.4 Example: `POST /chat`

**Validation rules:**
- `message`: required non-empty string, trimmed, max **10,000 characters** (`400` if empty or over limit).
- `history`: optional array (default `[]`) of `{ "role": "user" | "assistant", "content": string }`, capped at the most recent 20 messages.

**Request:**

```json
{
  "message": "Make my task list: gym, email, revise maths",
  "history": []
}
```

**Response (`200 OK`):**

```json
{
  "reply": "I've added three tasks to your list: gym, email, and revise maths.",
  "toolsUsed": ["create_task"],
  "tasksCreated": [
    { "id": "task_1", "title": "Gym", "dueDate": null, "done": false },
    { "id": "task_2", "title": "Email", "dueDate": null, "done": false },
    { "id": "task_3", "title": "Revise maths", "dueDate": null, "done": false }
  ]
}
```

> **UI Sync Contract:** Returning `tasksCreated` (and/or re-fetching `GET /tasks` on the client whenever `toolsUsed` includes `"create_task"`) ensures tasks created through chat appear in the task panel immediately without a page reload.

### 6.5 Task Endpoints

#### `GET /tasks`

**Response (`200 OK`):**

```json
{
  "tasks": [
    {
      "id": "task_1",
      "title": "Revise DBMS unit 2",
      "dueDate": "2026-12-13",
      "done": false,
      "createdAt": "2026-12-12T10:00:00.000Z"
    }
  ]
}
```

#### `POST /tasks`

**Request:**

```json
{
  "title": "Revise DBMS unit 2",
  "dueDate": "2026-12-13"
}
```

**Response (`201 Created`):**

```json
{
  "id": "task_1",
  "title": "Revise DBMS unit 2",
  "dueDate": "2026-12-13",
  "done": false,
  "createdAt": "2026-12-12T10:00:00.000Z"
}
```

#### `PATCH /tasks/:id`

**Request (any subset of fields):**

```json
{
  "done": true
}
```

**Response (`200 OK`):** Returns the updated task object.

#### `DELETE /tasks/:id`

**Response (`200 OK`):**

```json
{
  "deleted": true,
  "id": "task_1"
}
```

### 6.6 Agent Tools

| Tool | Input Schema | Output | Notes |
| --- | --- | --- | --- |
| `calculator` | `{ expression: string }` (max 200 chars) | `{ result: number \| string }` | Evaluated safely with `mathjs` |
| `create_task` | `{ title: string, dueDate?: string }` (`YYYY-MM-DD`) | Saved task object (`id`, `title`, `dueDate`, `done: false`) | Can be called multiple times in one round |

### 6.7 Error Codes

All error responses use a consistent JSON format: `{ "error": "Human-readable message" }`.

| Code | Meaning |
| --- | --- |
| `400` | Missing or invalid input (e.g., empty message, >10,000 chars, invalid task fields) |
| `401` | Sign-in token missing or invalid (when Firebase auth is enabled) |
| `404` | Task or route not found |
| `429` | Too many requests (rate limit exceeded) |
| `500` | Unexpected server error |
| `502` | AI service unavailable or upstream OpenAI failure |

---

## 7. Database Design

Firebase is optional. **Version 1** stores tasks in server memory (reset on server restart) so the application runs locally with only an OpenAI API key. When Firebase is enabled (`ENABLE_FIREBASE=true`), Firestore stores user data under the following document hierarchy:

```text
users/{userId}
  tasks/{taskId}
  chats/{chatId}
    messages/{messageId}
```

| Collection | Field | Type | Description |
| --- | --- | --- | --- |
| `users` | `name` | `string` | Display name |
| `users` | `email` | `string` | Sign-in email |
| `users` | `createdAt` | `timestamp` | Account creation time |
| `tasks` | `title` | `string` | Task text |
| `tasks` | `dueDate` | `string \| null` | Date as `YYYY-MM-DD`, optional |
| `tasks` | `done` | `boolean` | Completion status |
| `tasks` | `createdAt` | `timestamp` | Creation time |
| `chats` | `title` | `string` | Conversation name |
| `chats` | `updatedAt` | `timestamp` | Last activity |
| `messages` | `role` | `string` | `"user"` or `"assistant"` |
| `messages` | `content` | `string` | Message text |
| `messages` | `createdAt` | `timestamp` | Sent time |

**Security rule:** A signed-in user can read and write only documents under their own `users/{userId}` path. Because the backend's Firebase Admin SDK bypasses Firestore client security rules, the server middleware **must** verify the Firebase ID token on every authenticated request and derive `userId` exclusively from the verified token (never from the request body or URL).

---

## 8. UI/UX Design

### 8.1 Main Screen (Desktop)

```text
+----------------------------------------------------------------+
| SmartMate                                         [Sign in]    |
+---------------------------------------------+------------------+
|  Assistant: Hi! How can I help?             |  Today's tasks   |
|                                             |  [ ] Revise [x]  |
|          You: Plan my study tomorrow        |  [✓] Notes  [x]  |
|                                             |                  |
|  Assistant: Here is your plan...            |  [+ Add task]    |
|  [Error state: Failed to reply. [Retry]]    |                  |
+---------------------------------------------+------------------+
| [Summarize] [Study plan] [Tasks]            |                  |
| [ Type a message... (0/10,000)     ] [Send] |                  |
| Notice: Messages are sent to OpenAI.        |                  |
+---------------------------------------------+------------------+
```

### 8.2 Mobile Screen (360 px+)

```text
+--------------------------+
| SmartMate      [Tasks 2] |
+--------------------------+
|  Chat messages           |
|  (User right / AI left)  |
|                          |
+--------------------------+
| [Summarize] [Plan]       |
| [ Message...    ] [Send] |
| Sent to OpenAI.          |
+--------------------------+
```

### 8.3 Design Guidelines

- Use a clean light (white) or dark-grey background with one primary accent colour, such as indigo.
- Align user messages on the right and assistant messages on the left.
- Show a typing/loading indicator while waiting for an assistant reply.
- Provide a **Retry** button on failed requests so the user can resend without retyping (NFR-05).
- Display a brief privacy notice near the composer stating that messages are sent to OpenAI for processing (NFR-07).
- Show character count / validation feedback when input approaches or exceeds 10,000 characters (FR-04).
- Quick-action buttons (`Summarize`, `Study plan`, `Tasks`) prefill the input box with a starter prompt.
- Include clear checkbox (`complete`) and delete (`×`) controls on each task item, plus an inline `+ Add task` form (FR-07).
- Label all buttons and inputs for accessibility (`aria-label`), support keyboard navigation (`Enter` to send, `Shift+Enter` for newline), and maintain strong text contrast.

---

## 9. Test Cases

Fill in the **Pass / Fail** column during verification. Items marked *(Auto)* can also be covered by Vitest + Supertest integration/unit tests.

| ID | Test | Input / Action | Expected Result | Pass / Fail |
| --- | --- | --- | --- | --- |
| TC-01 | General question | `"What is an API?"` | Relevant, clear answer | |
| TC-02 | Task list creation | `"Make my task list: gym, email, revise maths"` | Three tasks saved and immediately shown in task panel | |
| TC-03 | Summarization | Paste a 500-word article and ask to summarize | Shorter summary capturing the main points | |
| TC-04 | Study plan | `"Study plan for tomorrow, 3 hours, physics"` | Timed plan totalling about 3 hours | |
| TC-05 | Calculator *(Auto)* | `"What is 245 * 18?"` | Uses `calculator` tool and returns `4410` | |
| TC-06 | Follow-up context | `"Make it shorter"` right after generating a plan | Shorter version of the same plan | |
| TC-07 | Complete task *(Auto)* | Tick a task checkbox (`PATCH /api/tasks/:id`) | Task status updates to `done: true` and persists on reload (in-session) | |
| TC-08 | Empty message *(Auto)* | Press Send with empty or whitespace-only text | Nothing is sent (`400` if called via API) | |
| TC-09 | Long input *(Auto)* | Paste over 10,000 characters | Clear length-limit message (`400` on API); not sent to OpenAI | |
| TC-10 | API failure *(Auto)* | Use an invalid `OPENAI_API_KEY` | Friendly `502` error + Retry option; no crash and key not exposed | |
| TC-11 | Rate limit *(Auto)* | Send 21 `/api/chat` requests within one minute | 21st request returns `429` with clear message | |
| TC-12 | Mobile layout | Open app at 360 px viewport width | Responsive layout with no horizontal scrolling | |
| TC-13 | Data isolation (Firebase) *(Auto)* | Request another user's task with a different user token | `401`/`404` — access denied or not found | |
| TC-14 | Delete task *(Auto)* | Click delete on a task (`DELETE /api/tasks/:id`) | Task is removed from UI and backend store | |
| TC-15 | Manual task creation *(Auto)* | Use `+ Add task` in the task panel (`POST /api/tasks`) | Task is saved and displayed without using chat | |

---

## 10. Final Project Report

### 10.1 Abstract

SmartMate is a web-based AI personal assistant built with React, TypeScript, Node.js, Express, and the OpenAI API. It answers questions, manages daily tasks, summarizes text, generates study plans, and carries out simple actions through tool calling. The project demonstrates how a language model can be connected safely to application functions using schema validation, rate limiting, and bounded tool-execution loops.

### 10.2 Introduction and Methodology

The problem statement and objectives are defined in Sections 1 and 2. Development follows small, testable weekly milestones:

| Week | Activity |
| --- | --- |
| 1 | Obtain an OpenAI API key, initialise the repository, and set up the Express server |
| 2 | Connect the OpenAI Responses API and implement `POST /api/chat` with validation and rate limiting |
| 3 | Build the responsive React + TypeScript chat interface and task panel |
| 4 | Implement the `calculator` and `create_task` tool modules and agent loop |
| 5 | Add optional Firebase Auth & Firestore persistence and polish UI/UX |
| 6 | Run Vitest/Supertest and manual test cases, deploy frontend/backend, and complete this report |

### 10.3 Implementation

> *[After building: describe the main modules (`agent`, `tools`, `routes`, `client/src`), include short code extracts, and add screenshots of the desktop and mobile UI.]*

### 10.4 Results

> *[After testing: record the number of test cases passed (TC-01–TC-15), typical reply latency, and the live project URLs.]*

### 10.5 Challenges and Solutions

> *[Record the technical problems you encountered during implementation and how you resolved them.]*

### 10.6 Limitations

- Requires an active internet connection and a paid OpenAI API key.
- AI responses may occasionally be inaccurate or incomplete.
- Voice input, reminders, calendar/email integration, and file uploads are not included in this version.

### 10.7 Future Scope

- Voice input and text-to-speech output
- Scheduled reminders and push notifications
- Google Calendar integration
- Document upload and PDF summarization
- Support for Indian and other regional languages

### 10.8 Conclusion

> *[Complete after testing: state which objectives were met, summarize test outcomes, and reflect on key learnings.]*

### 10.9 References

- OpenAI API Documentation: https://developers.openai.com
- React Documentation: https://react.dev
- Express Documentation: https://expressjs.com
- Firebase Documentation: https://firebase.google.com/docs
- Tailwind CSS Documentation: https://tailwindcss.com/docs
