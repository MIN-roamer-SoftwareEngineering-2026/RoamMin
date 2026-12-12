# Beta Deployment Runbook (Draft)

This runbook records the public Beta URL, dated observations from the deployed application, and the server details still awaiting confirmation. Deployment evidence is tracked in [#74](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/issues/74) and [#142](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/issues/142).

## Confirmed server baseline

|Item|Confirmed value|
|-|-|
|Provider and region|Tencent Cloud, Singapore|
|Operating system|Ubuntu 22.04|
|Instance size|2 vCPU, 4 GB RAM|
|Network|Public port `80` has been tested; port `443` is allowed by the firewall|

The public IP and SSH command are intentionally omitted from this repository document. Share administrative access details only through the team's private channel. Never commit an SSH private key, password, `JWT\_SECRET`, database password, or provider API key.

## Deployment status

Public Beta URL: https://roammin-beta.119-28-115-209.sslip.io/

| Date (Beijing time) | Observed on the public deployment |
| --- | --- |
| 2026-12-05 | The HTTPS homepage returned HTTP 200 through Nginx. HTTP redirected to HTTPS with status 301. |
| 2026-12-09 21:00 | Registration returned 201 and login returned 200 for a newly created account. The frontend still served the December 4 bundle, `index-BO7g1rE5.js`. |
| 2026-12-10 09:15 | The AI itinerary endpoint returned 200 for a signed-in test user. The deployment owner still had to update the frontend, provision the demo account and record the deployment in #74. |

Sources: [public HTTP and HTTPS checks (#117)](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/issues/117) and [deployment follow-up and AI verification (#142)](https://github.com/MIN-roamer-SoftwareEngineering-2026/RoamMin/issues/142).

## Target architecture from Issue #74

Issue #74 requests Nginx to serve the frontend at `/` and proxy `/api` to the Spring Boot backend, with the backend managed by `systemd`. These are target requirements, not yet verified server settings. Confirm the final Nginx routes, service name, deploy directory, and application port with the deployment owner before documenting them as active configuration.

For production database setup, environment variables, backups, and cutover checks, follow [the Beta MySQL runbook](BETA_DATABASE.md). Keep production secrets in the server's environment or approved secret store, never in this repository.

## Remaining deployment facts to record

Ask the deployment owner to confirm each item after implementation:

* TLS certificate issuer and renewal method.
* Nginx site configuration and the frontend/API routing behavior.
* JDK and MySQL versions actually installed; production database name and storage/backup locations (never record credentials).
* Backend `systemd` unit name, environment-file location (not its contents), working directory, and listening port.
* Frontend/backend build and release directories, deployment command or script, and rollback procedure.
* Health-check URL and observed response. Confirm that the health endpoint exists in the deployed build before listing it as available.
* Acceptance results: mobile-network HTTPS access, registration, trip creation, member invitation, persistence after restart/redeploy, and one rollback rehearsal.

## Current acceptance status

* \[ ] HTTPS URL opens from a phone on mobile data.
* \[ ] Registration, trip creation, and invitation work on the deployed instance.
* \[ ] Data survives a backend restart and a redeploy.
* \[ ] Rollback has been demonstrated once.
* \[ ] Public Beta URL has been added to the Beta summary.

Do not mark an item complete based only on firewall rules or a planned configuration; record the test result from the running deployment.
