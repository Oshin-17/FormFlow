# FormFlow – Production Deployment Steps

## 1. Purpose

This document describes the deployment of FormFlow to an Azure Linux VM, covering infrastructure setup, CI/CD, release management, deployment, verification and recovery.

**Deployment stack:**
- Azure Linux VM – Production hosting.
- Docker Compose – Container management.
- Docker Hub – Image registry.
- GitHub Actions – CI/CD automation.
- Semantic Release – Automated versioning and release management.
- SSH – Remote deployment.

FormFlow uses a single deployment environment without a separate staging environment.

## 2. Production Architecture

The application runs as three Docker containers on a single Azure VM:

| Service | Responsibility |
|---|---|
| Nginx | Frontend and API reverse proxy. |
| Node.js / Express | Application logic. |
| PostgreSQL | Persistent data storage. |

Only Nginx exposes a public application port. Backend and database communication occurs through a private Docker network.

![Production deployment architecture](./screenshots/01-deployment-architecture.png)

## 3. Prerequisites and Infrastructure Setup

### 3.1 Repository and Registry

Ensure the following are available:

- GitHub repository with approved application code.
- Frontend and backend Dockerfiles.
- Production Docker Compose configuration.
- Deployment and rollback scripts.
- Docker Hub repositories for frontend and backend images.

### 3.2 GitHub Actions Configuration

Configure the following repository secrets and variables:

| Name | Purpose |
|---|---|
| `DOCKERHUB_USERNAME` | Registry authentication. |
| `DOCKERHUB_TOKEN` | Docker Hub access token. |
| `VM_SSH_PRIVATE_KEY` | SSH authentication. |
| `VM_HOST` | Azure VM public IP. |
| `VM_USER` | VM deployment username. |

### 3.3 Azure VM Preparation

Provision an Ubuntu Linux VM with sufficient resources.

Configure the Network Security Group to allow:

- TCP 22 – SSH administration.
- TCP 80 – HTTP traffic.

Install Docker Engine and Docker Compose.

Verify:

```bash
docker --version
docker compose version
docker ps
```

Create the application directory:

```bash
sudo mkdir -p /opt/formflow
```

Prepare the production environment:

```text
/opt/formflow/
├── docker-compose.prod.yml
├── .env
└── scripts/
    ├── deploy.sh
    └── rollback.sh
```

Configure the `.env` file with database credentials and the selected release tag:

```env
POSTGRES_USER=formflow_user
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=formflow
IMAGE_TAG=v1.0.0
```

Restrict access:

```bash
chmod 600 /opt/formflow/.env
```

Authenticate the VM with Docker Hub using a least-privilege access token.

Ensure PostgreSQL uses a named Docker volume for persistent storage.

![Azure VM and Docker configuration](./screenshots/02-infrastructure-setup.png)

## 4. Automated Build and Release

GitHub Actions automates image building, publishing and release management.

### 4.1 Image Build

A push to `main` triggers the CI workflow.

The workflow:

1. Checks out the source code.
2. Builds frontend and backend images.
3. Embeds Git SHA build information.
4. Tags images with the Git short SHA.
5. Pushes images to Docker Hub.

Example:

```text
formflow-frontend:a1b2c3d
formflow-backend:a1b2c3d
```

Both images originate from the same Git commit.

![Successful image build and publishing](./screenshots/03-image-build.png)

### 4.2 Semantic Release

Semantic Release manages versioning using Conventional Commits.

| Commit | Version increment |
|---|---|
| `fix:` | PATCH |
| `feat:` | MINOR |
| Breaking change | MAJOR |

The release process:

1. Analyses commit history.
2. Determines the next version.
3. Generates release notes and changelog.
4. Creates the Git tag and GitHub release.

Example: `v1.0.0`

![Semantic Release workflow](./screenshots/04-semantic-release.png)

### 4.3 Image Promotion

After release creation, the corresponding SHA-built images are promoted to SemVer tags without rebuilding.

Example:

```text
formflow-frontend:v1.0.0
formflow-backend:v1.0.0
```

Verify that the SHA and SemVer tags have matching image digests for each service.

Deployment proceeds only after both images are successfully promoted and verified.

![Docker Hub image promotion and digest verification](./screenshots/05-image-promotion.png)

## 5. Production Deployment

GitHub Actions connects to the Azure VM through SSH and initiates deployment.

The deployment process:

1. Records the currently deployed release.
2. Updates `IMAGE_TAG` in the production `.env` file.
3. Pulls the approved frontend and backend images.
4. Deploys using Docker Compose.
5. Checks container status.

Example commands:

```bash
docker compose -f docker-compose.prod.yml pull

docker compose -f docker-compose.prod.yml up -d

docker compose -f docker-compose.prod.yml ps
```

Production deployment must not remove the PostgreSQL persistent volume.

![Successful production deployment](./screenshots/06-production-deployment.png)

## 6. Deployment Verification

Verify the application after deployment.

**Frontend:**

```bash
curl -f http://localhost/
```

**Backend health:**

```bash
curl -f http://localhost/api/health
```

**Application version:**

```bash
curl -f http://localhost/api/version
```

Confirm that:

- Frontend is accessible.
- Backend and database connectivity are healthy.
- The expected release version and Git SHA are returned.
- Frontend and backend images match the approved release.
- A test form submission is successfully persisted in PostgreSQL.

A deployment is successful only after the required checks pass.

![Production deployment verification](./screenshots/07-deployment-verification.png)

## 7. Rollback and Recovery

FormFlow supports application rollback to a previously deployed release.

If deployment verification fails:

1. Retrieve the previous release tag.
2. Restore the previous `IMAGE_TAG`.
3. Pull the previous application images.
4. Recreate the application services.
5. Verify application health and version.

Manual rollback is also available through the rollback script or GitHub Actions workflow.

**Database protection:** Application rollback does not automatically reverse database migrations or restore deleted records. Database backups and backward-compatible migrations must be managed separately.

A failed deployment must remain reported as failed, even when recovery succeeds.

## 8. Deployment Completion Criteria

A deployment is complete when:

- Both application images are successfully promoted.
- The approved SemVer release is deployed.
- All required containers are running and healthy.
- Frontend and backend health checks pass.
- The expected version and Git SHA are confirmed.
- Image identities match the approved release.
- Form submission and database persistence are verified.

**Deployment principle:** Every production release must be traceable to a Git commit, verifiable after deployment and recoverable to a previous known-good application version.