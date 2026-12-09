# FormFlow – Production Deployment Steps

## 1. Purpose

This document describes the procedures for deploying FormFlow to the production environment hosted on a Microsoft Azure Linux Virtual Machine.

It covers infrastructure preparation, Docker image publishing, release management, production deployment, verification and recovery.

The deployment process uses:

- GitHub Actions for CI/CD automation.
- Docker Hub for container image storage.
- Release Please for automated Semantic Versioning.
- Docker Compose for production container management.
- SSH for remote deployment to the Azure VM.

Production deployments will use approved Semantic Version tags rather than arbitrary Git SHA tags.

**Environment note:** FormFlow uses a single Azure VM deployment environment. There is no separate staging or production-like environment. Deployment verification and testing will therefore be performed on the same VM.

## 2. Deployment Architecture

FormFlow will run on a single Azure Linux Virtual Machine.

The production environment consists of:

| Component | Responsibility |
|---|---|
| Azure Linux VM | Hosts the application. |
| Docker Engine | Runs application containers. |
| Docker Compose | Manages application services. |
| Nginx | Serves frontend files and proxies API requests. |
| Node.js / Express | Handles application logic. |
| PostgreSQL | Stores submitted form data. |
| Docker Hub | Stores frontend and backend images. |
| GitHub Actions | Automates image publishing and deployment. |

The frontend, backend and database will run as separate containers.

Only Nginx will publish a public application port.

**Screenshot placeholder:**

`[SCREENSHOT 01 – DEPLOYMENT ARCHITECTURE]`

Show the final deployment architecture illustrating the Azure VM, three containers, Docker Compose, Docker Hub and GitHub Actions.

## 3. Prerequisites

Before deployment, the following requirements must be satisfied.

### 3.1 Source code and repository

- FormFlow source code is available in the GitHub repository.
- The `main` branch contains the approved application changes.
- Conventional Commits are used for release-related commits.
- Dockerfiles exist for the frontend and backend.
- A production Docker Compose configuration is available.
- Production deployment scripts are included in the repository.

### 3.2 Container registry

The following Docker Hub repositories must exist:

- `formflow-frontend`
- `formflow-backend`

GitHub Actions must have permission to push images to both repositories.

The production VM must have permission to pull the required images.

### 3.3 GitHub Actions configuration

The following secrets and variables must be configured.

| Name | Type | Purpose |
|---|---|---|
| `DOCKERHUB_USERNAME` | Secret | Docker Hub authentication. |
| `DOCKERHUB_TOKEN` | Secret | Authenticate image publishing. |
| `VM_SSH_PRIVATE_KEY` | Secret | Authenticate SSH deployment. |
| `VM_HOST` | Variable | Azure VM public IP address. |
| `VM_USER` | Variable | SSH deployment username. |

The VM user must have the necessary permissions to execute Docker Compose deployment commands.

### 3.4 Production environment configuration

The VM must have a production `.env` file containing:

```env
POSTGRES_USER=formflow_user
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=formflow

IMAGE_TAG=v1.0.0
```

The values above are illustrative placeholders.

The actual database credentials must be securely configured on the VM.

The `.env` file must have restricted filesystem permissions and must not be committed to GitHub.

## 4. One-Time Infrastructure Preparation

This section describes the initial production environment setup. These steps are not repeated for every application release.

### Step 1: Provision the Azure VM

Create an Ubuntu Linux Virtual Machine in Microsoft Azure.

The VM must have:

- A public IP address.
- Sufficient CPU and memory for the three application services.
- Adequate disk space for containers and database storage.
- SSH access for administration and automated deployment.

Configure the Azure Network Security Group to allow:

- TCP port 22 for SSH, restricted to trusted source IPs where practical.
- TCP port 80 for public HTTP access.

PostgreSQL and the backend application port must not be publicly exposed.

**Screenshot placeholder:**

`[SCREENSHOT 02 – AZURE VM PROVISIONING]`

Show the provisioned Azure VM and its relevant configuration, including operating system, VM status and networking details. Hide sensitive information where necessary.

### Step 2: Install Docker Engine and Docker Compose

Install Docker Engine and the Docker Compose plugin on the VM.

Verify the installations:

```bash
docker --version
docker compose version
```

Confirm that Docker is operational:

```bash
docker ps
```

**Screenshot placeholder:**

`[SCREENSHOT 03 – DOCKER INSTALLATION]`

Show the terminal output confirming successful Docker Engine and Docker Compose installation.

### Step 3: Prepare the production directory

Create a dedicated directory for the application.

```bash
sudo mkdir -p /opt/formflow
```

Set appropriate ownership and permissions for the deployment user.

The production directory will contain:

```text
/opt/formflow/
├── docker-compose.prod.yml
├── .env
└── scripts/
    ├── deploy.sh
    └── rollback.sh
```

The Compose configuration and scripts will be transferred from the repository through the deployment process.

### Step 4: Configure production environment variables

Create the production `.env` file.

```bash
nano /opt/formflow/.env
```

Add the required database configuration and initial image tag.

Restrict access:

```bash
chmod 600 /opt/formflow/.env
```

**Screenshot placeholder:**

`[SCREENSHOT 04 – PRODUCTION ENVIRONMENT CONFIGURATION]`

Show the `.env` file being configured or its permissions using a command such as `ls -l`. Do not expose the actual database password or other secrets in the screenshot.

### Step 5: Configure Docker Hub authentication

Authenticate the VM with Docker Hub using a least-privilege access token.

```bash
docker login -u DOCKERHUB_USERNAME
```

The actual token must be supplied securely when prompted, not embedded in the command or stored in the repository.

The VM must be able to pull images from the FormFlow repositories.

### Step 6: Prepare persistent database storage

The Docker Compose configuration must define a named volume for PostgreSQL data.

The volume must remain independent of application container recreation.

The deployment process must never use commands that remove production volumes as part of normal application deployment or rollback.

**Screenshot placeholder:**

`[SCREENSHOT 05 – PERSISTENT DATABASE VOLUME]`

Show the Docker Compose volume configuration and, after initialization, the PostgreSQL volume using `docker volume ls`.

## 5. Automated Build and Image Publishing

This process begins when changes are pushed to the `main` branch.

### Step 1: Trigger GitHub Actions

A push to `main` triggers the CI workflow.

The workflow checks out the repository and prepares the build environment.

### Step 2: Build frontend and backend images

GitHub Actions builds the two application images independently.

Example image names:

```text
formflow-frontend
formflow-backend
```

Both images must be built from the same Git commit.

### Step 3: Embed build information

The Git short SHA is embedded into the application build information.

The backend will use this information to identify the exact source commit running in production.

### Step 4: Apply Git SHA tags

Each image receives a Git short SHA tag.

Example:

```text
formflow-frontend:a1b2c3d
formflow-backend:a1b2c3d
```

### Step 5: Push images to Docker Hub

GitHub Actions authenticates with Docker Hub using the configured credentials.

The SHA-tagged images are pushed to their respective repositories.

The workflow must fail if either image fails to build or publish.

**Screenshot placeholders:**

`[SCREENSHOT 06 – GITHUB ACTIONS BUILD SUCCESS]`

Show the successful GitHub Actions workflow run, including frontend and backend image build and publishing stages.

`[SCREENSHOT 07 – DOCKER HUB SHA IMAGE TAGS]`

Show the frontend and backend repositories in Docker Hub with their corresponding Git SHA tags.

## 6. Automated Release Management

Release Please manages the official release version.

### Step 1: Analyse Conventional Commits

Release Please examines the commit history on `main`.

It determines the appropriate version increment based on the Conventional Commits specification.

Examples:

| Commit type | Expected version increment |
|---|---|
| `fix:` | PATCH |
| `feat:` | MINOR |
| Breaking change | MAJOR |
| `docs:` | No release increment by default |

### Step 2: Create or update the Release PR

Release Please generates a Release PR containing:

- Proposed Semantic Version.
- Changelog.
- Release metadata.
- Version updates where applicable.

### Step 3: Review and approve the Release PR

The team reviews the proposed release.

Once approved, the Release PR is merged into `main`.

### Step 4: Create the official release

Release Please creates the corresponding Git tag and GitHub release.

Example:

```text
v1.2.0
```

The Git tag identifies the source commit associated with the release.

**Screenshot placeholders:**

`[SCREENSHOT 08 – RELEASE PLEASE PULL REQUEST]`

Show the generated Release PR with its proposed version and changelog.

`[SCREENSHOT 09 – GITHUB RELEASE CREATED]`

Show the approved GitHub release and its associated Git tag.

## 7. Docker Image Promotion

After the official release is created, the release workflow promotes the existing SHA-built images.

### Step 1: Identify the release commit

The workflow retrieves the Git commit associated with the generated release tag.

### Step 2: Locate the corresponding images

The workflow identifies the frontend and backend images built from that exact commit.

For example:

```text
formflow-frontend:a1b2c3d
formflow-backend:a1b2c3d
```

### Step 3: Apply Semantic Version tags

The corresponding images receive the official release tag.

```text
formflow-frontend:v1.2.0
formflow-backend:v1.2.0
```

### Step 4: Verify image digests

The workflow verifies that the SHA-tagged and SemVer-tagged images have matching content digests for each respective service.

The frontend and backend must both originate from the same release commit.

The images are promoted without rebuilding the application.

### Step 5: Confirm release readiness

Production deployment is permitted only after both images have been successfully promoted and verified.

If promotion fails, deployment must not proceed.

**Screenshot placeholders:**

`[SCREENSHOT 10 – DOCKER HUB SEMVER IMAGE TAGS]`

Show the frontend and backend images with their approved Semantic Version tags.

`[SCREENSHOT 11 – IMAGE DIGEST VERIFICATION]`

Show evidence that the SHA-tagged and SemVer-tagged images have matching digests for each service. This may be captured from the workflow logs or Docker Hub image details.

## 8. Production Deployment

After successful image promotion, GitHub Actions initiates the production deployment workflow.

### Step 1: Connect to the production VM

GitHub Actions establishes an SSH connection using the configured private key.

The deployment process operates within:

```text
/opt/formflow
```

### Step 2: Record the current production version

Before changing the deployment configuration, the deployment script records the currently running `IMAGE_TAG`.

This value represents the previous known-good release.

It will be retained for automatic recovery if the new deployment fails.

### Step 3: Set the new release version

The deployment process updates the production `.env` file.

Example:

```env
IMAGE_TAG=v1.2.0
```

The update must preserve the existing database credentials and other configuration values.

### Step 4: Pull the selected images

Docker Compose pulls the images associated with the selected SemVer tag.

```bash
docker compose -f docker-compose.prod.yml pull
```

### Step 5: Deploy the application

Recreate the application services using Docker Compose.

```bash
docker compose -f docker-compose.prod.yml up -d
```

The deployment must not remove the PostgreSQL named volume.

The database service should not be unnecessarily recreated during an application-only release. Where appropriate, deployment should target the frontend and backend services without unnecessarily recreating their dependencies.

### Step 6: Confirm container status

Check the running containers:

```bash
docker compose -f docker-compose.prod.yml ps
```

Confirm that the required services are running and healthy.

**Screenshot placeholders:**

`[SCREENSHOT 12 – GITHUB ACTIONS DEPLOYMENT WORKFLOW]`

Show the deployment workflow successfully connecting to the Azure VM and executing the deployment.

`[SCREENSHOT 13 – DOCKER COMPOSE RUNNING CONTAINERS]`

Show the frontend, backend and PostgreSQL containers running on the Azure VM.

## 9. Post-Deployment Verification

A deployment is not considered successful simply because Docker Compose starts the containers.

The application must pass the following verification checks.

### Step 1: Verify frontend availability

Send an HTTP request to the public application endpoint.

```bash
curl -f http://localhost/
```

A successful response confirms that Nginx is serving the frontend.

### Step 2: Verify backend health

Check the public health endpoint:

```bash
curl -f http://localhost/api/health
```

The backend health endpoint must confirm application availability and required database connectivity.

### Step 3: Verify application version

Check the version endpoint:

```bash
curl -f http://localhost/api/version
```

Example response:

```json
{
  "service": "formflow-backend",
  "version": "1.2.0",
  "gitSha": "a1b2c3d"
}
```

Confirm that the reported release version and Git SHA match the intended deployment.

### Step 4: Verify running image identity

Inspect the running containers and their image references.

Confirm that:

- Frontend uses the intended release image.
- Backend uses the intended release image.
- Both images belong to the same approved release.
- Their image digests match the promoted release artifacts.

### Step 5: Verify form submission

Submit a test form through the public application interface.

Confirm that:

1. The frontend successfully sends the request.
2. Nginx forwards the request to Express.
3. The backend validates the submitted information.
4. PostgreSQL stores the submission.
5. The application returns the expected response.

### Step 6: Confirm deployment success

The deployment is considered successful when all required health, version, image identity and functional checks pass.

The deployed release and its Git SHA should be recorded in the deployment history.

**Screenshot placeholders:**

`[SCREENSHOT 14 – FRONTEND ACCESSIBILITY]`

Show FormFlow successfully loaded in a browser using the Azure VM's public IP address.

`[SCREENSHOT 15 – BACKEND HEALTH CHECK]`

Show the successful response from `/api/health`.

`[SCREENSHOT 16 – APPLICATION VERSION VERIFICATION]`

Show the `/api/version` response containing the expected release version and Git SHA.

`[SCREENSHOT 17 – SUCCESSFUL FORM SUBMISSION]`

Show a successful form submission through the deployed application.

`[SCREENSHOT 18 – DATABASE PERSISTENCE VERIFICATION]`

Show the submitted record in PostgreSQL, using the actual database table and schema.

## 10. Automatic Recovery

If a new deployment fails its post-deployment verification:

1. Stop considering the new deployment successful.
2. Retrieve the previously recorded production release tag.
3. Restore the previous `IMAGE_TAG` in the production `.env` file.
4. Pull the previous release images.
5. Recreate the application services using Docker Compose.
6. Verify application health.
7. Confirm the restored version through `/api/version`.
8. Report the failed deployment and recovery outcome.

The deployment workflow must report failure even if automatic recovery succeeds.

A successful recovery does not mean the new release was successfully deployed.

**Screenshot placeholder:**

`[SCREENSHOT 19 – AUTOMATIC RECOVERY EVIDENCE]`

If automatic recovery is implemented and tested, show the failed deployment verification, rollback execution and restored application version.

## 11. Database Migration Considerations

Application releases may introduce changes to the database schema.

Database migrations must be designed to support safe deployment and rollback.

The preferred approach is backward-compatible, incremental migrations.

For example:

- Add new database columns without immediately removing old ones.
- Allow old and new application versions to operate against the transitional schema.
- Deploy the new application version.
- Remove obsolete schema elements only in a later release after compatibility is no longer required.

Destructive database migrations must not be combined casually with application deployments.

Database backups should be maintained independently of container image backups.

Application rollback does not automatically reverse database migrations.

## 12. Deployment Restrictions

The following practices are prohibited during production deployment:

- Deploying images using the `latest` tag.
- Deploying frontend and backend images from different release commits.
- Rebuilding images simply to apply a SemVer tag.
- Proceeding with deployment if image promotion fails.
- Exposing PostgreSQL or the backend directly to the public internet.
- Deleting the PostgreSQL named volume during application deployment.
- Committing production credentials to GitHub.
- Declaring deployment successful without post-deployment verification.

## 13. Deployment Completion Criteria

A production deployment is considered complete when:

- Both application images have been successfully promoted.
- The selected SemVer release is deployed.
- All required containers are running and healthy.
- The frontend is publicly accessible.
- The backend health endpoint succeeds.
- The database is accessible to the backend.
- The version endpoint reports the expected release and Git SHA.
- Frontend and backend image identities match the approved release.
- A functional form submission succeeds.
- The deployment outcome is recorded.

## 14. Final Deployment Principle

FormFlow follows a controlled release-and-deployment process.

Images are built and identified by Git SHA, promoted to approved Semantic Version tags, and deployed through GitHub Actions.

Every production deployment must be traceable to a specific Git commit, pass verification checks and retain a known recovery path.

The objective is to ensure that production deployments are repeatable, verifiable and recoverable without unnecessarily disrupting persistent application data.