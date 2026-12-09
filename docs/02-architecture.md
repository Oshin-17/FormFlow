# FormFlow – System Architecture

## 1. Architecture Overview

FormFlow is a three-tier form-submission application consisting of three independently deployable services:

1. **Frontend:** Nginx serving the user interface and proxying API requests.
2. **Backend:** Node.js and Express handling application logic, form submissions and health/version endpoints.
3. **Database:** PostgreSQL storing submitted form data persistently.

The three services will run as separate Docker containers on a single Microsoft Azure Linux Virtual Machine, managed using Docker Compose.

The architecture separates presentation, application processing and data storage while allowing the services to communicate through a private Docker network.

## 2. High-Level Architecture

```mermaid
flowchart TD
    U[User / Browser]
    VM[Azure Linux VM]
    
    subgraph DC[Docker Compose Environment]
        subgraph NET[Private Docker Network]
            FE[Nginx Frontend Container]
            BE[Node.js / Express Backend Container]
            DB[(PostgreSQL Container)]
            VOL[(Persistent Docker Volume)]
        end
    end

    U -->|HTTP :80| FE
    FE -->|API Requests| BE
    BE -->|SQL Connection| DB
    DB --> VOL
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| User / Browser | Access the FormFlow interface and submit forms. |
| Azure VM | Provides the production compute environment. |
| Nginx | Serves frontend files and reverse proxies API requests. |
| Node.js / Express | Handles business logic and database operations. |
| PostgreSQL | Stores submitted form data. |
| Docker Volume | Maintains database data independently of container recreation. |
| Docker Compose | Manages service configuration, networking, volumes and lifecycle. |

## 3. Application Components

### 3.1 Frontend – Nginx

The frontend container uses Nginx as both a web server and reverse proxy.

**Responsibilities:**

- Serve the FormFlow HTML, CSS and JavaScript files.
- Handle incoming HTTP requests on port 80.
- Forward API requests to the backend service.
- Return application responses to the user's browser.

**Networking:**

- Publishes host port 80.
- Communicates with the backend through the private Docker network.
- Does not communicate directly with PostgreSQL.

**Request handling:**

Nginx handles two categories of requests:

1. Requests for frontend resources are served directly from the frontend container.
2. Requests beginning with `/api/` are forwarded to the backend.

Example:

```text
Browser
   |
   | GET /api/health
   |
   v
Nginx
   |
   | GET /health
   |
   v
Express Backend
```

The `/api/` prefix is removed when forwarding requests to the backend.

### 3.2 Backend – Node.js / Express

The backend container runs the FormFlow application using Node.js and Express.

**Responsibilities:**

- Implement application business logic.
- Receive and validate form submissions.
- Process submitted form data.
- Store valid submissions in PostgreSQL.
- Provide health and version endpoints.
- Handle database communication.

**Networking:**

- Does not publish a host port.
- Accepts application requests from Nginx through the private Docker network.
- Communicates with PostgreSQL through the private Docker network.

**Application endpoints:**

| Endpoint | Purpose |
|---|---|
| `GET /health` | Checks application and required database availability. |
| `GET /version` | Returns the running application build information. |
| `POST /submissions` | Validates and stores form submissions. |

Through Nginx, the externally accessible endpoint paths will be:

| Public endpoint | Backend endpoint |
|---|---|
| `/api/health` | `/health` |
| `/api/version` | `/version` |
| `/api/submissions` | `/submissions` |

The version endpoint will return information embedded into the application image during its build.

Example response:

```json
{
  "service": "formflow-backend",
  "version": "1.2.0",
  "gitSha": "a1b2c3d"
}
```

The version will reflect the actual build running inside the container, not simply the deployment configuration.

### 3.3 Database – PostgreSQL

PostgreSQL provides persistent storage for FormFlow.

**Responsibilities:**

- Store submitted form data.
- Maintain database records independently of application container recreation.
- Provide database access to the backend.

**Networking and persistence:**

- Does not publish a host port.
- Accepts database connections only through the private Docker network.
- Uses a named Docker volume for persistent data storage.

The backend will authenticate with PostgreSQL using credentials supplied through environment variables.

The database will not be directly accessible from the public internet.

## 4. Container Networking

Docker Compose will provide the networking environment for the three services.

The containers will communicate using their Compose service names rather than public IP addresses.

Example:

```text
Frontend → Backend

http://backend:3000

Backend → Database

postgresql://username:password@database:5432/formflow
```

The actual service names, ports and database configuration will be defined in the Docker Compose configuration.

### Port exposure

| Service | Container port | Published host port |
|---|---:|---:|
| Frontend (Nginx) | 80 | 80 |
| Backend (Express) | 3000 | None |
| Database (PostgreSQL) | 5432 | None |

Only Nginx will expose a public application port.

The Azure VM firewall will allow the required public HTTP traffic and SSH access for administration and deployment. PostgreSQL and the backend will not have publicly published ports.

## 5. Data Persistence

PostgreSQL data will be stored in a named Docker volume.

```text
PostgreSQL Container
        |
        v
Docker Named Volume
        |
        v
Persistent Database Data
```

This separates database storage from the lifecycle of the PostgreSQL container.

Consequently:

- Restarting the database container will not delete its stored data.
- Recreating the database container will not automatically delete its stored data.
- Deploying a new frontend or backend version will not require deleting the database volume.

**Important:** Docker volumes provide persistence, not a complete backup strategy. Database backups must be handled separately.

Application rollback will not automatically reverse database schema changes or restore deleted records.

## 6. Container Image Architecture

The frontend and backend will be built and maintained as separate Docker images.

The PostgreSQL image will use an appropriate pinned official image version.

### Image repositories

```text
Docker Hub
│
├── formflow-frontend
│   ├── a1b2c3d
│   └── v1.2.0
│
└── formflow-backend
    ├── a1b2c3d
    └── v1.2.0
```

The frontend and backend images will use two complementary tagging mechanisms:

- Git short SHA for identifying individual builds.
- Semantic Versioning for identifying official releases.

The release workflow will promote the existing SHA-built images to SemVer tags without rebuilding them.

Both application images must correspond to the same approved release commit.

Production deployment will reference explicit SemVer tags through the `IMAGE_TAG` variable in the VM's environment configuration.

The `latest` tag will not be used for production deployments.

## 7. CI/CD and Release Architecture

GitHub Actions will manage the application's automated delivery process.

The pipeline will consist of three main stages.

### 7.1 Build stage

Triggered by pushes to the `main` branch.

Responsibilities:

1. Check out the source code.
2. Build frontend and backend Docker images.
3. Embed Git SHA build information.
4. Tag images using the Git short SHA.
5. Push the images to Docker Hub.

### 7.2 Release stage

Release Please will manage Semantic Versioning using Conventional Commits.

Responsibilities:

1. Analyse commit history.
2. Determine the next release version.
3. Generate or update the Release PR.
4. Generate release notes and changelog.
5. Create the Git tag and GitHub release after approval and merge.
6. Promote the corresponding SHA-built images to SemVer tags.
7. Verify the promoted image digests.

### 7.3 Deployment stage

Triggered only after successful release image promotion and verification.

Responsibilities:

1. Connect to the Azure VM through SSH.
2. Set the approved release tag in the production `.env` file.
3. Pull the corresponding Docker images.
4. Deploy using Docker Compose.
5. Perform post-deployment health checks.
6. Verify the running version.
7. Attempt automatic recovery if deployment verification fails.

## 8. Production Deployment Architecture

The production environment will consist of:

- One Azure Linux Virtual Machine.
- Docker Engine.
- Docker Compose.
- Three application services.
- One persistent PostgreSQL volume.
- A private Docker network.

The production configuration will be stored on the VM.

The `.env` file will contain the required database configuration and selected application image tag.

Example:

```env
POSTGRES_USER=formflow_user
POSTGRES_PASSWORD=your_secure_password
POSTGRES_DB=formflow

IMAGE_TAG=v1.2.0
```

The actual production credentials will be securely configured on the VM and will never be committed to GitHub.

GitHub Actions will use its configured secrets and variables to authenticate with Docker Hub and connect to the VM.

## 9. Health Checks and Deployment Verification

Deployment verification will confirm that the application is functioning as expected.

The verification process will include:

1. Confirming that the Nginx frontend responds successfully.
2. Confirming that the backend health endpoint is accessible through Nginx.
3. Confirming that the backend can communicate with PostgreSQL.
4. Confirming that the version endpoint returns the expected release version and Git SHA.
5. Confirming that the running application image digests match the intended release.

A deployment will only be considered successful after the required verification checks pass.

If verification fails, the deployment process will attempt to restore the previous known-good release.

## 10. Rollback Architecture

FormFlow will support manual and automatic application rollback.

### Manual rollback

An operator can trigger the GitHub Actions rollback workflow or execute the rollback script directly on the VM.

The rollback process will:

1. Identify the previous known-good release.
2. Update `IMAGE_TAG` to the selected SemVer release.
3. Pull the corresponding application images.
4. Recreate the application services using Docker Compose.
5. Verify application health.
6. Confirm the restored version through `/api/version`.

### Automatic rollback

If a new deployment fails its post-deployment verification, the deployment script will attempt to restore the previously deployed release.

### Database protection

Rollback will restore the application images and deployment configuration.

It will not automatically revert PostgreSQL data or schema changes.

Database changes must therefore remain compatible with the rollback strategy.

## 11. Security Architecture

The architecture applies the following security principles:

- Nginx is the only publicly exposed application service.
- Backend and database ports are not published on the VM.
- Application services communicate through the private Docker network.
- Database credentials are stored in the production VM's `.env` file.
- GitHub Actions secrets store deployment and registry authentication credentials.
- Docker Hub access uses least-privilege tokens.
- SSH access is authenticated using a private key.
- Production secrets are excluded from source control.
- The production `.env` file has restricted filesystem permissions.

## 12. Architectural Summary

FormFlow uses a three-tier architecture deployed on a single Azure Linux VM.

Nginx serves the frontend and acts as the public entry point, Express handles application processing, and PostgreSQL provides persistent data storage.

Docker Compose manages the application containers, networking and persistent storage.

GitHub Actions automates image building, publishing and deployment, while Release Please handles Semantic Versioning and release preparation.

Production deployments use approved SemVer-tagged images, with health verification and a defined rollback procedure.

The architecture prioritizes simplicity, traceability, controlled releases, security and recovery readiness while keeping infrastructure costs manageable.