# FormFlow – System Architecture

## 1. Architecture Overview

FormFlow is a three-tier application consisting of three independently deployable services:

1. **Frontend:** Nginx serves the user interface and proxies API requests.
2. **Backend:** Node.js and Express handle application logic, form submissions and database operations.
3. **Database:** PostgreSQL provides persistent data storage.

The application runs on a single Azure Linux VM, with Docker Compose managing containers, networking and persistent storage.

## 2. High-Level Architecture

```mermaid
flowchart TD
    U[User / Browser]

    subgraph VM[Azure Linux VM]
        subgraph DC[Docker Compose]
            subgraph NET[Private Docker Network]
                FE[Nginx Frontend]
                BE[Node.js / Express Backend]
                DB[(PostgreSQL)]
                VOL[(Persistent Volume)]
            end
        end
    end

    U -->|HTTP :80| FE
    FE -->|API Requests| BE
    BE -->|SQL| DB
    DB --> VOL
```

## 3. Application Components

| Component | Responsibility |
|---|---|
| Nginx | Serves frontend assets and reverse proxies API requests. |
| Express | Handles application logic, validation and form submissions. |
| PostgreSQL | Stores submitted form data. |
| Docker Compose | Manages containers, networking and volumes. |
| Azure VM | Hosts the production environment. |

### Request Flow

- Browser requests for frontend resources are served by Nginx.
- Requests beginning with `/api/` are forwarded to Express.
- Express communicates with PostgreSQL over the private Docker network.

Example:

```text
Browser → Nginx → Express → PostgreSQL
```

### Application Endpoints

| Public endpoint | Backend endpoint | Purpose |
|---|---|---|
| `/api/health` | `/health` | Application health |
| `/api/version` | `/version` | Running build information |
| `/api/submissions` | `/submissions` | Form submission |

The version endpoint exposes the version and Git SHA embedded during the image build.

## 4. Container Networking and Persistence

Docker Compose provides a private network through which services communicate using their service names.

| Service | Container port | Published port |
|---|---:|---:|
| Frontend | 80 | 80 |
| Backend | 3000 | None |
| PostgreSQL | 5432 | None |

Only Nginx exposes a public application port.

PostgreSQL uses a named Docker volume to preserve database data across container restarts and recreation.

Database backups remain a separate operational responsibility.

## 5. Container Images and Versioning

Frontend and backend are maintained as separate Docker images in Docker Hub.

Each image uses two tags:

- **Git short SHA:** Identifies the specific source build.
- **Semantic Version:** Identifies an official release.

Example:

```text
Docker Hub
├── formflow-frontend
│   ├── a1b2c3d
│   └── v1.0.0
│
└── formflow-backend
    ├── a1b2c3d
    └── v1.0.0
```

Semantic Release automates version calculation and release creation using Conventional Commits.

Release image tags are assigned to the corresponding SHA-built images without rebuilding them.

Production deployments use explicit SemVer tags through the `IMAGE_TAG` variable. The `latest` tag is not used for production deployments.

## 6. CI/CD Architecture

GitHub Actions automates the build, release and deployment processes.

### Build and Publish

- Build frontend and backend Docker images.
- Embed Git SHA build information.
- Tag images with the Git short SHA.
- Push images to Docker Hub.

### Release Management

Semantic Release:

- Analyses Conventional Commits.
- Determines the next semantic version.
- Generates release notes and changelog.
- Creates Git tags and GitHub releases.
- Promotes the corresponding SHA-built images to SemVer tags.
- Verifies image digests.

### Production Deployment

The deployment process:

1. Connects to the Azure VM through SSH.
2. Updates the production `IMAGE_TAG`.
3. Pulls the approved application images.
4. Deploys using Docker Compose.
5. Performs health and version checks.
6. Attempts recovery if verification fails.

## 7. Production Configuration

The production environment consists of:

- Azure Linux VM.
- Docker Engine and Docker Compose.
- Frontend, backend and PostgreSQL containers.
- Private Docker network.
- Persistent PostgreSQL volume.

Production configuration and credentials are maintained on the VM.

Example `.env`:

```env
POSTGRES_USER=formflow_user
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=formflow

IMAGE_TAG=v1.0.0
```

Secrets are excluded from source control. GitHub Actions uses configured secrets for registry authentication and SSH deployment.

## 8. Deployment Verification and Rollback

Deployment verification checks:

- Frontend availability.
- Backend health through Nginx.
- Database connectivity.
- Expected version and Git SHA.
- Deployed image digests.

If verification fails, the deployment process attempts to restore the previous known-good release.

Manual rollback is also supported through the rollback workflow or VM deployment script.

**Database consideration:** Application rollback does not automatically reverse database schema changes or restore deleted records. Database changes must remain compatible with the rollback strategy.

## 9. Security

The architecture applies the following security controls:

- Only Nginx exposes a public application port.
- Backend and database ports remain unpublished.
- Services communicate through a private Docker network.
- Production credentials remain outside source control.
- GitHub Actions uses secrets for deployment and registry authentication.
- Docker Hub uses least-privilege access tokens.
- SSH authentication uses a private key.
- Production environment files have restricted permissions.

## 10. Architectural Summary

FormFlow uses a three-tier architecture hosted on a single Azure Linux VM.

Docker Compose manages the application services, networking and persistent storage.

GitHub Actions automates image building and delivery, while Semantic Release manages versioning and release creation.

Production deployments use SHA-traceable, SemVer-tagged images with health verification and rollback support.

The architecture prioritizes simplicity, deployment traceability, security and recoverability.