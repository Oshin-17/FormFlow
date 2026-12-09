# FormFlow – Incident Report and Recovery Test

| Field | Value |
|---|---|
| Incident title | Backend failure after faulty configuration change |
| Environment | Single Azure Linux VM, Docker Compose (frontend/Nginx, Node.js/Express backend, PostgreSQL) |
| Test window | To be completed |
| Performed by | To be completed |
| Severity | To be completed (see Section 6) |
| Status | To be completed (Resolved / Open) |

---

## 1. Purpose

This document records a planned incident exercise on FormFlow. The goal is to show that an application failure can be **detected, investigated, traced to a real root cause, fixed, and verified**, and that the fix does not damage persistent data.

**Environment constraint:** FormFlow has no separate staging environment, so the exercise is run on the same Azure VM during a planned testing window. The fault is controlled and reversible, and the database is never modified or deleted.

## 2. Incident Scenario

### Description

A bad configuration change is applied to the backend: the database password in the backend's environment configuration is set to an incorrect value, and the backend container is recreated. This mimics a common real-world cause of outages, a faulty release or config change.

The backend can no longer authenticate to PostgreSQL. The frontend (served by Nginx) and the database remain up, but API requests and form submissions fail.

> The root cause is **not assumed in advance**. During the exercise it must be found from the evidence (container status, logs, health endpoint), as it would be in a real incident.

### Expected impact

- Frontend page may still load.
- `/api/health` and form submissions fail.
- No form data is processed during the failure.
- Existing PostgreSQL records are unaffected.

### Classification

| Attribute | Description |
|---|---|
| Affected component | Node.js / Express backend |
| Trigger | Incorrect backend database credential (config change) |
| Data loss expected | No |
| Database modified | No (only the backend's credential variable is changed) |
| Recovery method | Restore the correct configuration and recreate the backend container |

## 3. Prerequisites

Before starting, confirm:

- FormFlow is deployed on the Azure VM and reachable on the public IP (port 80 only).
- Frontend, backend and PostgreSQL containers are running.
- A successful form submission has been made and at least one test record exists in PostgreSQL.
- `/api/health` and `/api/version` respond through Nginx on port 80.
- The test is performed in a planned window.
- A **backup of the configuration file** is taken (below).

Record the deployed version and back up the config:

```bash
cd /opt/formflow

docker compose ps
curl http://localhost/api/version

# Back up the env file so the fault can be reverted exactly
cp .env .env.backup-incident-test
```

> Use the actual env file and variable names from your `docker-compose.yml` (the examples use `.env` and `DB_PASSWORD`). Never show real passwords in screenshots.

## 4. Incident Simulation

### Step 1: Record the normal state (baseline)

Submit a test form in the browser, then run:

```bash
date -u
docker compose ps
curl -f http://localhost/api/health
```

Note the time. This is the "normal application state verified" timestamp.

**Screenshots:**

- `screenshots/incident/01-normal-application.png`: FormFlow working and a successful form submission.
- `screenshots/incident/02-normal-container-status.png`: all three containers running.
- `screenshots/incident/03-normal-health-check.png`: successful health response.

### Step 2: Introduce the fault

Change the backend's database password variable to an incorrect value, then recreate the backend so it picks up the change (a plain `restart` does not re-read the env file):

```bash
date -u
sed -i 's/^DB_PASSWORD=.*/DB_PASSWORD=wrong-password-for-test/' .env
docker compose up -d backend
```

Do **not** change the PostgreSQL service's own password or touch its volume.

**Screenshot:**

- `screenshots/incident/04-fault-introduced.png`: terminal showing the change being applied (mask secrets).

### Step 3: Observe the symptoms

Wait a few seconds, then check the application:

```bash
date -u
curl -i http://localhost/api/health
```

Open FormFlow in the browser and attempt a form submission. Record:

- Whether the frontend loads.
- The HTTP status returned by the health endpoint (for example 500/502/503 or no response).
- Whether the form submission succeeds or fails, and the error shown.
- **How the issue was detected** (for example failed health check, failed submission, browser error).

**Screenshots:**

- `screenshots/incident/05-frontend-during-incident.png`: frontend availability during the incident.
- `screenshots/incident/06-api-failure.png`: failed health check or API call.
- `screenshots/incident/07-form-submission-failure.png`: failed form submission.

### Step 4: Investigate

Work from symptoms to cause:

```bash
date -u
docker compose ps
docker compose logs --tail=100 backend
docker compose logs --tail=50 database
docker compose logs --tail=50 frontend
```

The investigation should answer:

1. Which containers are running, restarting or exited?
2. Does the backend log show an error (for example a database authentication failure)?
3. Does the PostgreSQL log show rejected login attempts?
4. Is the frontend healthy, with the failure isolated to the backend's database connection?
5. What changed recently? (Compare the current `.env` with `.env.backup-incident-test`.)

```bash
diff .env.backup-incident-test .env
```

Record the exact log lines that identify the cause (mask any secrets).

**Screenshots:**

- `screenshots/incident/08-container-status-during-incident.png`: Compose status of all services.
- `screenshots/incident/09-backend-logs.png`: backend log showing the error.
- `screenshots/incident/10-database-and-frontend-status.png`: evidence that the database and frontend are otherwise healthy.
- `screenshots/incident/11-config-diff.png`: config difference identifying the change (secrets masked).

## 5. Root Cause Analysis

Complete this section using the evidence gathered in Section 4.

| Area | Finding |
|---|---|
| Affected service | To be completed |
| Immediate cause | To be completed (expected: backend unable to authenticate to PostgreSQL) |
| Underlying cause | To be completed (expected: incorrect DB credential introduced by a config change) |
| Frontend status | To be completed |
| Database status | To be completed |
| User impact | To be completed |
| Data loss | To be completed |

Because this was a planned test, the underlying cause was introduced deliberately. In a real incident the cause would have to be found from logs and recent changes alone, and this exercise follows that same path.

## 6. Severity Assessment

Assign a severity based on the **observed** impact, and justify it.

| Item | Assessment |
|---|---|
| Severity (Low / Medium / High / Critical) | To be completed |
| Justification | To be completed (for example: all form submissions failed for N minutes; no data lost) |

## 7. Corrective Action and Recovery

### Step 1: Restore the correct configuration

```bash
date -u
cp .env.backup-incident-test .env
diff .env.backup-incident-test .env   # should show no differences
docker compose up -d backend
docker compose ps
```

### Step 2: Verify the backend

```bash
curl -f http://localhost/api/health
docker compose logs --tail=50 backend
```

The health endpoint should respond successfully and the logs should show a successful database connection. If it does not, keep investigating before declaring the incident resolved.

### Step 3: Verify application functionality

- Frontend loads.
- API requests succeed.
- A new form submission is accepted.

### Step 4: Verify database persistence

Confirm that the record created before the incident is still present, and that the new submission is stored.

```bash
docker compose exec database psql -U <db_user> -d <db_name> -c "SELECT * FROM <submissions_table>;"
```

> Replace the placeholders with your actual database user, database name and table.

**Screenshots:**

- `screenshots/incident/12-configuration-restored.png`: config restored and backend recreated.
- `screenshots/incident/13-health-check-restored.png`: successful health check after recovery.
- `screenshots/incident/14-application-recovered.png`: FormFlow working and a new submission succeeding.
- `screenshots/incident/15-database-persistence.png`: old and new records present in PostgreSQL.

## 8. Before / During / After Comparison

| Check | Before | During | After |
|---|---|---|---|
| Frontend availability | To be completed | To be completed | To be completed |
| Backend container state | To be completed | To be completed | To be completed |
| `/api/health` | To be completed | To be completed | To be completed |
| Form submission | To be completed | To be completed | To be completed |
| PostgreSQL service | To be completed | To be completed | To be completed |
| Existing records | To be completed | To be completed | To be completed |

## 9. Incident Timeline

Use the `date -u` timestamps captured during the test.

| Event | Timestamp (UTC) |
|---|---|
| Normal state verified | To be completed |
| Fault introduced | To be completed |
| Failure first observed / detected | To be completed |
| Investigation started | To be completed |
| Root cause identified | To be completed |
| Corrective action applied | To be completed |
| Recovery verified | To be completed |

| Metric | Value |
|---|---|
| Time to detect (fault introduced → failure observed) | To be completed |
| Time to identify root cause | To be completed |
| Time to recover (fault introduced → recovery verified) | To be completed |

## 10. Lessons Learned and Follow-up Actions

Complete after the test. Suggested areas, to be confirmed or adjusted based on what actually happened:

| Follow-up action | Reason | Status |
|---|---|---|
| Add Docker `healthcheck` for the backend (and `depends_on` with health condition) | Detect an unhealthy backend automatically | To be completed |
| Set `restart: unless-stopped` on services | Recover from crashes without manual action | To be completed |
| Validate required environment variables at backend startup | Fail fast with a clear error message | To be completed |
| Monitor `/api/health` with alerting | Detect failures before users report them | To be completed |
| Keep config under version control / use tested rollback for bad releases | Make bad changes easy to revert | To be completed |
| Keep database data on a named volume | Data survives container recreation | To be completed |

## 11. Acceptance Criteria

The test is successful when:

- [ ] The fault was introduced and the failure was observed and documented.
- [ ] The affected component was correctly identified from evidence (logs and status), not assumed.
- [ ] The root cause is documented with real log or config evidence.
- [ ] Severity is assigned and justified.
- [ ] The correct configuration was restored and the backend recovered.
- [ ] The health endpoint responds successfully after recovery.
- [ ] Form submissions work again.
- [ ] Pre-existing PostgreSQL records remain intact.
- [ ] Timeline, metrics and screenshots are recorded from the actual test.

## 12. Evidence Rules

- Store screenshots in `screenshots/incident/` and reference them at the relevant steps.
- Evidence must come from the actual test. Placeholders must not be presented as proof.
- Do not expose passwords, tokens, private keys or other secrets in screenshots or logs. Mask them before saving.
- Delete `.env.backup-incident-test` from the VM after the test is complete.

## 13. Conclusion

To be completed **after** the test, in the past tense and based on actual results. It should state:

- What failed and how it was detected.
- The confirmed root cause.
- How and how quickly the service was restored.
- Whether data integrity was preserved.
- The follow-up improvements identified.