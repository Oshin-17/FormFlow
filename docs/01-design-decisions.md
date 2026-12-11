# FormFlow – Design Decisions

## 1. Project Overview

FormFlow is a three-tier web application designed to demonstrate containerization, automated CI/CD, release management and production deployment.

The application consists of:

- **Frontend:** Nginx serving the user interface.
- **Backend:** Node.js and Express handling application logic and form submissions.
- **Database:** PostgreSQL storing submitted data.

The application runs on an Azure Linux VM using Docker Compose.

## 2. Architecture Decisions

### 2.1 Service Separation

Each application tier runs in its own container.

| Service | Technology | Responsibility |
|---|---|---|
| Frontend | Nginx | Serves the UI and proxies API requests |
| Backend | Node.js / Express | Handles business logic and database operations |
| Database | PostgreSQL 16 | Stores application data |

Only the frontend publishes a public port (80). The backend and database communicate over the private Docker network.

This separation provides service isolation, easier maintenance and independent container management.

### 2.2 Versioning and Image Tagging

FormFlow uses Semantic Versioning (SemVer) for application releases.

Conventional Commits determine the release type:

- `feat:` – MINOR release.
- `fix:` – PATCH release.
- Breaking changes – MAJOR release.

Semantic Release automates version calculation, Git tagging and GitHub Release publication.

Frontend and backend images are tagged with the corresponding release version.

Example:

- `oshin17/formflow-frontend:v1.0.3`
- `oshin17/formflow-backend:v1.0.3`

Both services are built and deployed as part of the same pipeline execution.

### 2.3 CI/CD Pipeline

GitHub Actions automates the production delivery process.

The pipeline consists of three stages:

**1. Semantic Release**
- Analyzes Conventional Commits.
- Determines the next version.
- Creates the Git tag and GitHub Release.
- Exposes release information to subsequent jobs.

**2. Build**
- Builds frontend and backend Docker images.
- Tags images with the release version.
- Pushes images to Docker Hub.

**3. Deploy**
- Connects to the Azure VM through SSH.
- Updates the deployment to the selected release version.
- Pulls the Docker images.
- Deploys services using Docker Compose.

### 2.4 Secrets Management

| Configuration | Storage |
|---|---|
| PostgreSQL credentials | VM `.env` |
| Docker Hub credentials | GitHub Actions Secrets |
| VM SSH private key | GitHub Actions Secrets |
| VM public IP | GitHub Actions Variable |

Security practices:

- Never commit production secrets.
- Exclude `.env` from Git.
- Use `.env.example` for configuration templates.
- Use least-privilege Docker Hub access tokens.
- Keep PostgreSQL inaccessible from the public network.

## 3. Deployment and Availability

Production runs on a single Azure Linux VM.

Docker Compose manages the frontend, backend and PostgreSQL containers.

The frontend exposes port `80`, while the backend and database remain internal to the Docker network.

Deployment verification includes:

- Checking container status.
- Checking backend and database health.
- Confirming the deployed image versions.
- Testing application accessibility and functionality.

### Rollback

Previous release images are retained in Docker Hub to support recovery.

A rollback involves selecting a previous release version and redeploying its images through Docker Compose.

## 4. Design Trade-offs

**Single production environment:** A second environment was excluded to reduce infrastructure costs.

**Docker Compose:** Selected because the application has only three services and does not require Kubernetes.

**Single public entry point:** Only Nginx is publicly exposed, reducing direct access to internal services.

**Semantic Release:** Automates release versioning and publication without requiring a separate Release PR approval process.

## 5. Design Principle

FormFlow prioritizes automated delivery, release traceability, service isolation and deployment reliability while keeping infrastructure simple and cost-effective.

Every production release should have an identifiable version, corresponding container images and a recovery path.