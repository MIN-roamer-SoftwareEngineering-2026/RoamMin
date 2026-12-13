# MIN-roamer

[![CI](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/actions/workflows/ci.yml/badge.svg)](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/actions/workflows/ci.yml)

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


### Linux and macOS

Open a second terminal in the project root and run:

```sh
export JWT_SECRET="$(openssl rand -base64 32)"
cd backend
mvn -DskipTests package
java -jar target/min-roamer-api-0.1.0-SNAPSHOT.jar
```

Keep the terminal open. Open the frontend URL printed by Vite.

Verify the frontend-to-backend connection:

```sh
curl -i http://localhost:5173/api/v1/auth/me
```

An HTTP 401 response is expected without authentication.

### Verify the connection

With both servers running, open a new PowerShell window and run:

```powershell
curl.exe -i http://localhost:5173/api/v1/auth/me
```

If Vite printed a different port, use that port instead of `5173`.
Expect `401 Unauthorized` with the message `Authentication required`. This
confirms that the frontend reached the backend. The endpoint requires a signed-in user.


The production profile uses MySQL 8. See the [database and deployment runbook](docs/BETA_DATABASE.md).

## Backend environment variables

Set these in the environment that starts the backend. For a local H2 run with registration and login, only `JWT_SECRET` is required. Restart the backend after changing its environment.

| Variable | When to set it | Value or default |
| --- | --- | --- |
| `JWT_SECRET` | Every backend run | Use a signing key such as the one generated in [Backend](#backend). Keep the same key across restarts if existing tokens should remain valid. |
| `SPRING_PROFILES_ACTIVE` | MySQL deployment | Set to `prod` to load the MySQL configuration. Leave unset for the default local H2 setup. |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | With the `prod` profile | MySQL JDBC URL, database username and password. See the [database runbook](docs/BETA_DATABASE.md). |
| `DB_SCHEMA_MODE` | Optional with `prod` | Defaults to `update`. Use `validate` when the schema has already been prepared. |
| `DASHSCOPE_API_KEY` | Live AI features | Provider API key. Keep it on the backend. |
| `QWEN_ENDPOINT`, `QWEN_MODEL` | Live AI features | Provider endpoint and model identifier. Both default to empty. See the [AI setup guide](docs/AI_ASSISTANT.md). |
| `QWEN_TIMEOUT` | Optional for AI requests | Provider request timeout. Defaults to `45s`. |


### Route provider configuration

The backend routing controller supports these Spring properties:

| Property | Default / purpose |
| --- | --- |
| `app.amap.api-key` | Empty; enables Amap routing when configured. |
| `app.amap.transit-city` | `0591` (Fuzhou). |
| `app.routing.osrm.enabled` | `true`; enables OSRM routing when the Amap key is absent. |
| `app.routing.osrm.base-url` | `https://router.project-osrm.org` |

Refer to `backend/src/main/resources/application.yml` for environment variable mappings. Keep provider credentials on the backend.

Without an Amap key, public transport routes returned by OSRM are estimates and do not contain real bus or subway line information.

## Troubleshooting

### H2 reports that the database is already in use

The default H2 database is a file under `backend/data/`. Check whether another backend or database client has that same file open. If the running backend is the one you need, use it. Otherwise close the connection or press `Ctrl+C` in that backend's terminal, then start the intended backend once from its `backend` directory. Keep the existing data files.

### Port 5173 or 8080 is already in use

To identify the listener on Windows, run this in a separate PowerShell window.

```powershell
Get-NetTCPConnection -State Listen -LocalPort 5173,8080 -ErrorAction SilentlyContinue |
    Select-Object LocalPort, OwningProcess
```

If the listener belongs to an older checkout, press `Ctrl+C` in its own terminal. To serve the intended checkout on exactly port `5173`, run `npm.cmd run dev -- --port 5173 --strictPort` in its `frontend` directory. The Vite proxy expects the backend on `8080`. Repeat [Verify the connection](#verify-the-connection) using the frontend URL you opened.

### Vite reports `EBUSY` while watching files on Windows

The Vite configuration already enables polling. Note the path in the error. Stop duplicate dev servers for that checkout and close any program holding the reported file, then restart `npm.cmd run dev` from `frontend`. If the file is in a synced directory and the error persists, try a checkout in an ordinary local folder.

### The app works but the AI assistant returns `503`

One possible cause is missing provider configuration. In the PowerShell window used to launch the backend, check whether these values are present without displaying the credentials.

```powershell
[bool]$env:DASHSCOPE_API_KEY
[bool]$env:QWEN_ENDPOINT
[bool]$env:QWEN_MODEL
```

If any result is `False`, set the missing value using the [AI setup guide](docs/AI_ASSISTANT.md), restart the backend in that window, and retry while signed in. If all three are present and the error persists, check the backend log and provider availability.

### Route planning fails or only shows a preview

Check the backend routing provider configuration and network connectivity. Without an Amap key, the backend can use OSRM when enabled. Bus and subway results from this fallback are previews, not actual public transport schedules.

If routing is unavailable, inspect the backend logs and retry with a supported travel mode. See the [API contract](docs/API.md#post-routes).

## Demo accounts

For a fresh local H2 database, register two test accounts in the app. Sign in with the first account, create a trip, and invite the second account by username. Then sign in with the second account and confirm that the shared trip appears in My Trips.

For a public Beta deployment, use only team-approved demo accounts. Share passwords through the team's private channel; never commit passwords, JWT secrets, or provider API keys to this repository.

## Current scope

- Authentication: register, login, current user, logout on the client
- User profile: edit nickname, avatar URL, bio, and language
- User search endpoint for trip-member invitations
- Frontend foundations: routing, API client, Zustand auth state, Chinese/English strings, Tailwind CSS
- AI Travel Assistant: day-by-day drafts and multi-turn chat via server-side Qwen configuration. See the [AI setup and API guide](docs/AI_ASSISTANT.md).

User pages now include a dark navy/orange traveler center, profile editing and avatar upload, personal content tabs, user search, and Chinese/English support. See [用户模块运行与说明](docs/USER_MODULE.md).

The destination module (C team) adds a public Fuzhou places list with keyword and category filtering plus a detail page; it falls back to a local sample until the places API is available. See [Destination module](docs/DESTINATION_MODULE.md).

- Trip management: create trips, invite members, publish trips and manage favorites.
- Itinerary planning: organize destinations by day and reorder saved stops.
- Route planning: walking, driving, cycling, bus and subway route previews.
- Expense management: record and list trip expenses.
- Personal space: personal travel content and the travel meadow.
- Buddy posts: create, list and delete travel companion posts.

See the [API contract](docs/API.md) and [trip routing contract](docs/TRIP_ROUTING_CONTRACT.md) for implementation details.

## Beta deployment

Public Beta URL: https://roammin-beta.119-28-115-209.sslip.io/

- [Deployment and maintenance guide](docs/BETA_DEPLOYMENT.md)
- [MySQL database runbook](docs/BETA_DATABASE.md)
- [Map tile deployment](docs/MAP_TILE_DEPLOYMENT.md)
- [AI configuration](docs/AI_ASSISTANT.md)
