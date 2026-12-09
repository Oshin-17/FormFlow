# FormFlow Rollback Test

## 1. Purpose

This document describes how to test the rollback mechanism for FormFlow.

The purpose is to verify that if a newly deployed application release causes problems, the application can be restored to a previously working version without losing submitted form data.

FormFlow uses Docker Compose to manage its frontend, backend and PostgreSQL services on a single Azure Linux VM.

**Environment constraint:** This project has only one deployment environment. There is no staging or separate production-like environment. Therefore, rollback testing will be performed on the same Azure VM during a planned testing window.

## 2. Rollback objectives

The rollback test should demonstrate that:

- A previously deployed application version can be identified.
- The application can be returned to that known-good version.
- The correct frontend and backend images are restored.
- The application becomes accessible after rollback.
- The backend reports the restored version.
- Previously submitted form data remains available in PostgreSQL.

## 3. Test prerequisites

Before starting the test, ensure that:

- FormFlow has been successfully deployed to the Azure VM.
- At least two application releases are available in Docker Hub.
- The previous release is known to work.
- Both frontend and backend images have the corresponding release tags.
- The Docker Compose configuration and rollback script are available on the VM.
- The production `.env` file is present and contains the current `IMAGE_TAG`.
- PostgreSQL data is stored in a persistent Docker volume.

Example releases:

| Release | Purpose |
|---|---|
| `v1.0.0` | Previous known-good release |
| `v1.1.0` | Newer release used for rollback testing |

The versions above are examples. The actual versions used during testing should be recorded.

## 4. Rollback test procedure

### Step 1: Verify the current deployment

Before starting the test, confirm that the application is running correctly.

Run on the Azure VM:

```bash
cd /opt/formflow

docker compose ps
```

Check the application version:

```bash
curl http://localhost/api/version
```

Also, open the application in a browser and submit a test form.

Record the submitted data so that it can be checked after rollback.

**Screenshot evidence:**

- `screenshots/rollback/01-before-rollback.png` — Application accessible before rollback.
- `screenshots/rollback/02-before-rollback-version.png` — Current version returned by the version endpoint.
- `screenshots/rollback/03-before-rollback-containers.png` — Running Docker Compose services.

### Step 2: Record the current release

Check the current image tag:

```bash
grep '^IMAGE_TAG=' .env
```

Record the current release and identify the previous known-good release.

For example:

```text
Current release: v1.1.0
Previous known-good release: v1.0.0
```

Confirm that the previous release images are available in Docker Hub before proceeding.

**Screenshot evidence:**

- `screenshots/rollback/04-release-tags.png` — Docker Hub showing the available frontend and backend release tags.

### Step 3: Perform the rollback

During the planned testing window, trigger the rollback using the manual rollback workflow or the rollback script on the VM.

Example:

```bash
./scripts/rollback.sh v1.0.0
```

The rollback process should:

1. Receive the previous known-good release tag.
2. Update `IMAGE_TAG` in the VM's `.env` file.
3. Pull the corresponding frontend and backend images.
4. Recreate the application services using Docker Compose.
5. Run the required health checks.
6. Confirm that the restored application is responding.

The PostgreSQL service and its persistent volume must not be deleted as part of this process.

**Important:** Do not use `docker compose down -v` or manually remove the PostgreSQL volume during rollback.

**Screenshot evidence:**

- `screenshots/rollback/05-rollback-execution.png` — Terminal or GitHub Actions showing the rollback being executed.
- `screenshots/rollback/06-rollback-completed.png` — Successful completion of the rollback process.

### Step 4: Verify the restored application

After rollback, confirm that the containers are running:

```bash
docker compose ps
```

Check the application version:

```bash
curl http://localhost/api/version
```

The response should identify the restored release and its associated Git commit.

For example:

```json
{
  "service": "formflow-backend",
  "version": "1.0.0",
  "gitSha": "previous-release-sha"
}
```

Also, open the application in a browser and confirm that it is accessible.

**Screenshot evidence:**

- `screenshots/rollback/07-restored-version.png` — Version endpoint showing the previous release.
- `screenshots/rollback/08-application-restored.png` — Application successfully accessible after rollback.

### Step 5: Verify database persistence

Submit another test form after rollback.

Then confirm that the form submitted before rollback is still available.

This verifies that restoring the application images did not remove the PostgreSQL data.

The database can be inspected using an appropriate PostgreSQL query, for example:

```sql
SELECT * FROM submissions;
```

The actual table and column names should match the implemented database schema.

**Screenshot evidence:**

- `screenshots/rollback/09-database-persistence.png` — Database records showing that previously submitted data remains available after rollback.
- `screenshots/rollback/10-post-rollback-submission.png` — Successful form submission after rollback.

## 5. Automatic rollback verification

The deployment design also includes automatic rollback when post-deployment verification fails.

If automatic rollback is implemented, it should be tested separately from the manual rollback procedure.

A controlled test should cause the deployment verification step to fail without deleting data or damaging the database. The deployment workflow should then restore the previous known-good release.

The evidence should show:

1. The new deployment failing its verification.
2. The automatic rollback being triggered.
3. The previous release being restored.
4. The version endpoint reporting the restored release.
5. The application becoming accessible again.

**Screenshot evidence:**

- `screenshots/rollback/11-deployment-verification-failure.png` — Failed post-deployment verification.
- `screenshots/rollback/12-automatic-rollback.png` — Automatic rollback execution and result.

This test should only be performed once the automatic rollback mechanism has been implemented. A successful manual rollback alone does not prove that automatic rollback works.

## 6. Rollback test results

Complete this table after performing the test.

| Test | Expected result | Actual result |
|---|---|---|
| Identify previous release | Previous known-good version identified | To be completed |
| Execute rollback | Previous release restored | To be completed |
| Verify containers | Application services running | To be completed |
| Verify application version | Previous version reported | To be completed |
| Verify application access | Application accessible | To be completed |
| Verify database persistence | Earlier form submissions retained | To be completed |
| Submit a new form | Submission succeeds after rollback | To be completed |

## 7. Acceptance criteria

The rollback test is considered successful when:

- The previous known-good release is restored.
- Frontend and backend images correspond to the intended release.
- The application responds successfully after rollback.
- The version endpoint reports the restored version and Git SHA.
- Previously submitted form data remains intact.
- A new form can be submitted after rollback.

Automatic rollback should be marked as successful only if its separate failure-verification test has also passed.

## 8. Evidence and documentation

All screenshots should be stored in:

```text
screenshots/rollback/
```

Screenshots should be referenced in this document and captured from the actual test execution.

No screenshot should be presented as evidence of a successful test until the corresponding test has actually been performed.

## 9. Important considerations

- Rollback restores application images; it does not automatically reverse database schema changes.
- Database migrations should be designed to remain compatible with the previous application version wherever possible.
- The PostgreSQL persistent volume must be preserved.
- The previous known-good images must remain available in Docker Hub.
- A successful rollback does not mean the failed release is fixed. The cause of the failed release should still be investigated before attempting another deployment.

## 10. Conclusion

This test demonstrates that FormFlow can recover from an unsuccessful application release by restoring a previously working version.

It also verifies that application rollback does not destroy persistent form-submission data.

The test is performed on the project's single Azure VM, without requiring a separate staging environment.