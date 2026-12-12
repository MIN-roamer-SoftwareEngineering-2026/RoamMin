# Beta Deployment and Maintenance Guide

## 1. Deployment overview

Public Beta URL:

https://roammin-beta.119-28-115-209.sslip.io/

The application consists of a React/Vite frontend, a Spring Boot backend and a MySQL 8 production database. Nginx serves the frontend and proxies backend requests.

Use the deployment maintainer's approved server paths, service names and credentials. Do not copy production secrets into the repository.

## 2. Requirements

- Linux server with Node.js 18+, JDK 17+ and Maven 3.9+
- MySQL 8
- Nginx with HTTPS configured
- Access to the approved release commit
- Production environment variables configured securely

## 3. Database and backend configuration

Follow the [Beta database runbook](BETA_DATABASE.md) to prepare the MySQL database and production profile.

Configure the following backend environment variables:

| Variable | Purpose |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | Set to `prod`. |
| `JWT_SECRET` | Persistent JWT signing secret. |
| `DB_URL` | Production MySQL JDBC URL. |
| `DB_USERNAME` | Production database username. |
| `DB_PASSWORD` | Production database password. |
| `DB_SCHEMA_MODE` | Schema management mode. |
| `DASHSCOPE_API_KEY` | Required for live AI features. |
| `QWEN_ENDPOINT` | AI provider endpoint. |
| `QWEN_MODEL` | AI model identifier. |
| `QWEN_TIMEOUT` | Optional AI request timeout. |

See [AI configuration](AI_ASSISTANT.md) for provider setup.

Keep credentials in the server's protected environment configuration. Reuse the JWT secret across routine restarts.

## 4. Build the release

From a clean checkout of the approved release commit:

```sh
git rev-parse --short HEAD

cd backend
mvn -DskipTests package
cd ..

cd frontend
npm ci
npm run build
cd ..
```

Use the backend JAR under `backend/target/` and the frontend build under `frontend/dist/`.

Do not deploy a release with failed CI checks.

## 5. Deploy the application

Review the repository's deployment resources:

- [Frontend deployment script](../scripts/deploy-beta-frontend.sh)
- [Nginx HTTP configuration](../scripts/beta/nginx-http.conf)
- [Nginx site configuration](../scripts/beta/nginx-site.conf)
- [Map tile deployment](MAP_TILE_DEPLOYMENT.md)

The deployment maintainer should:

1. Back up the current database, configuration and working release.
2. Install the approved backend JAR and frontend build using existing server paths.
3. Restart the existing backend service.
4. Validate Nginx configuration before reloading it.
5. Verify HTTPS, API forwarding and map tile delivery.

Nginx configuration validation:

```sh
sudo nginx -t
sudo systemctl reload nginx
```

For a systemd-managed backend, use its existing service name to check status and logs:

```sh
sudo systemctl status "$BACKEND_SERVICE"
sudo journalctl -u "$BACKEND_SERVICE" -n 100 --no-pager
```

Set `BACKEND_SERVICE` to the actual service name first.

## 6. Deployment acceptance

Perform these checks against the deployed URL:

- HTTPS opens successfully.
- Registration and login work.
- Destination discovery displays correctly.
- A user can create a trip and organize itinerary stops.
- The map and route planning work.
- A trip owner can invite another registered user.
- The invited user can see the shared trip.
- AI features work when provider configuration is available.
- My Space and the travel meadow display correctly.
- Desktop and mobile layouts remain usable.

Unauthenticated API forwarding check:

```sh
curl -i https://roammin-beta.119-28-115-209.sslip.io/api/v1/auth/me
```

An HTTP 401 response is expected for an unauthenticated request.

Use team-approved demo accounts. Keep account passwords out of this guide.

## 7. Backup and rollback

Use the [MySQL backup script](../scripts/beta/backup-mysql.sh) according to the database runbook. Verify its environment and backup destination before execution.

Before a release, record the deployed commit and retain the previous working JAR, frontend build and database backup.

If a deployment fails:

1. Stop further release changes and inspect the backend and Nginx logs.
2. Restore the previous working application artifacts.
3. Restore compatible configuration when necessary.
4. Restart the backend and validate Nginx.
5. Repeat the deployment acceptance checks.

Database restoration requires approval from the database maintainer. Avoid overwriting production data without verifying backup integrity and schema compatibility.

## 8. Troubleshooting and handoff

| Symptom | First check |
| --- | --- |
| HTTP 502 | Backend process and Nginx upstream configuration. |
| HTTP 401 | Whether a valid authentication token was supplied. |
| Database startup failure | MySQL availability, credentials and production profile. |
| AI HTTP 503 | Backend AI configuration and provider availability. |
| Route preview only | Amap key availability and OSRM fallback. |
| Missing map tiles | Same-origin tile proxy and upstream connectivity. |

See the [README](../README.md) for local startup troubleshooting.

Record the deployed commit, verification results and any known limitations in the deployment issue before final handoff.
