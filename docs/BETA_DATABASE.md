# Beta MySQL runbook

Local development keeps file-backed H2. Set `SPRING_PROFILES_ACTIVE=prod` for the deployed backend and provide its environment through systemd or the hosting secret store. The production profile selects the MySQL driver and requires these values.

| Setting | Value |
| --- | --- |
| `DB_URL` | JDBC URL for the allocated MySQL schema, such as `jdbc:mysql://127.0.0.1:3306/roammin` for the same VM |
| `DB_USERNAME` | Dedicated RoamMin database user |
| `DB_PASSWORD` | Provisioned database credential |
| `DB_SCHEMA_MODE` | Defaults to `update`. Set `validate` after the schema is prepared when runtime DDL is unnecessary |
| `JWT_SECRET` | Deployment signing secret |

Provision an empty `utf8mb4` schema. The application user needs schema-scoped permissions, including DDL while Hibernate prepares tables in `update` mode. A database change that fails during startup also fails the service. Keep database credentials in the backend environment and keep MySQL reachable only within the intended backend network.

## Demo data and cutover

1. Record the current release and back up the source database. Use the agreed demo dataset. For fresh demo accounts and trips, use the app's register, create-trip and invite APIs. For an existing H2 demo database, export the agreed rows and import the relevant MySQL tables in dependency order, preserving IDs and references. Treat native H2 SQL as H2 syntax and verify any converted values in a test database first.
2. Start the backend with the production profile and verify it connects to MySQL. Sign in with both demo accounts, create a Fuzhou trip, invite the second account and check its trip list. Restart the backend and check that login and membership still work.
3. Save a MySQL backup before a release that changes data or schema. Restore that backup to a separate test schema and verify the accounts and trips. Retain the previous JAR and its service configuration for rollback. Validate database compatibility before switching the old JAR back.

## Verification

Run `mvn test` in `backend` for the default development suite. CI also starts a fresh MySQL 8 service and checks the production profile. To reproduce the MySQL check, point `DB_URL`, `DB_USERNAME` and `DB_PASSWORD` at a separate test schema and run:

```sh
ROAMMIN_MYSQL_SMOKE=true mvn -Dtest=MySqlProfileTest test
```

The check verifies MySQL through JDBC metadata, registers temporary demo accounts and checks their shared trip through the API.

## Beta server checks

The existing `roammin-beta-mysql-backup.timer` runs nightly at 03:30 China Standard Time. A second nightly timer, `roammin-beta-backup.timer`, runs at 03:20 and uses [`scripts/beta/backup-mysql.sh`](../scripts/beta/backup-mysql.sh). An immediate run verified the compressed dump. The script leaves the checked archive under `/var/backups/roammin-beta` and stores no database password in the command or archive filename.

The `roammin-beta-health.timer` checks the HTTPS API and local MySQL socket every five minutes. Inspect recent results with `sudo journalctl -u roammin-beta-health.service -n 10`. The public `/api/v1/health` reports API liveness. The timer checks MySQL separately.

The [Beta deployment record](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/issues/74) has the build, release, and rollback commands. Switching the frontend release symlink does not modify the database.
