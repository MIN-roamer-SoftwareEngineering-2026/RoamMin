# Beta Deployment Runbook (Draft)

This document records the deployment facts confirmed so far. It is not a claim that the Beta service is live. Update the pending items only after the deployment owner verifies them on the server.

## Confirmed server baseline

|Item|Confirmed value|
|-|-|
|Provider and region|Tencent Cloud, Singapore|
|Operating system|Ubuntu 22.04|
|Instance size|2 vCPU, 4 GB RAM|
|Network|Public port `80` has been tested; port `443` is allowed by the firewall|

The public IP and SSH command are intentionally omitted from this repository document. Share administrative access details only through the team's private channel. Never commit an SSH private key, password, `JWT\_SECRET`, database password, or provider API key.

## Deployment status

* The server has been provisioned and its baseline details were reported by the team.
* HTTPS is **not yet verified**. A domain, Nginx configuration, and TLS certificate still need to be configured; the team plans to test HTTPS after that work.
* Public port `80` reachability was reported as tested. This does not by itself confirm that the frontend or API is deployed.
* Firewall access to port `443` is configured, but this does not confirm that HTTPS is serving traffic.

## Target architecture from Issue #74

Issue #74 requests Nginx to serve the frontend at `/` and proxy `/api` to the Spring Boot backend, with the backend managed by `systemd`. These are target requirements, not yet verified server settings. Confirm the final Nginx routes, service name, deploy directory, and application port with the deployment owner before documenting them as active configuration.

For production database setup, environment variables, backups, and cutover checks, follow [the Beta MySQL runbook](BETA_DATABASE.md). Keep production secrets in the server's environment or approved secret store, never in this repository.

## Remaining deployment facts to record

Ask the deployment owner to confirm each item after implementation:

* Public domain and HTTPS URL; certificate issuer and renewal method.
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
