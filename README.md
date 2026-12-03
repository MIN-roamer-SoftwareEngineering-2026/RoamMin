# MIN-roamer

Travel planning and social platform. The project is split into a React frontend and a Spring Boot backend.

## Requirements

- Node.js 18 or later
- JDK 17 or later
- Maven 3.9 or later

## Frontend

Open a terminal in the project root (the folder containing `frontend` and `backend`).

```sh
cd frontend
npm install
npm run dev
```

Keep the terminal open while using the app. Open the local URL printed by Vite
(usually http://localhost:5173). Vite forwards requests under `/api/v1` to the
backend at http://localhost:8080.


## Backend

On Windows, open a second PowerShell window in the project root. Keep the
frontend running in the first terminal.

Generate a local signing key for this PowerShell session, then start the backend:

```powershell
$key = [byte[]]::new(32)
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($key)
$rng.Dispose()
$env:JWT_SECRET = [Convert]::ToBase64String($key)

cd backend
mvn "-DskipTests" package
java -jar .\target\min-roamer-api-0.1.0-SNAPSHOT.jar
```

Keep this window open while using the app. The backend listens on port `8080`
and serves the API under `/api/v1`. By default, it stores local H2 data in
`backend/data/`.


### Verify the connection

With both servers running, open a new PowerShell window and run:

```powershell
curl.exe -i http://localhost:5173/api/v1/auth/me
```

If Vite printed a different port, use that port instead of `5173`.
Expect `401 Unauthorized` with the message `Authentication required`. This
confirms that the frontend reached the backend. The endpoint requires a signed-in user.


The production profile uses MySQL 8. See the [database and deployment runbook](docs/BETA_DATABASE.md).

## Current scope

- Authentication: register, login, current user, logout on the client
- User profile: edit nickname, avatar URL, bio, and language
- User search endpoint for trip-member invitations
- Frontend foundations: routing, API client, Zustand auth state, Chinese/English strings, Tailwind CSS
- AI Travel Assistant: day-by-day drafts and multi-turn chat via server-side Qwen configuration. See the [AI setup and API guide](docs/AI_ASSISTANT.md).

User pages now include a dark navy/orange traveler center, profile editing and avatar upload, personal content tabs, user search, and Chinese/English support. See [用户模块运行与说明](docs/USER_MODULE.md).

The destination module (C team) adds a public Fuzhou places list with keyword and category filtering plus a detail page; it falls back to a local sample until the places API is available. See [Destination module](docs/DESTINATION_MODULE.md).

Map, saved itinerary scheduling, budget, and community square modules are reserved for their owning teams. The personal homepage reuses the existing trip, favorite, buddy-post and member APIs.
