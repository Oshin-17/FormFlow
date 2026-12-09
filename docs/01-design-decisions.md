# FormFlow – Phase 0: Design Decisions

## 1. Project Overview

FormFlow is a three-tier form-submission application designed to demonstrate containerization, automated delivery, release management, version traceability and reliable rollback.

The application consists of three independently deployable services:

- **Frontend:** Nginx serving the user interface and proxying API requests.
- **Backend:** Node.js and Express handling business logic, form submissions and application health/version endpoints.
- **Database:** PostgreSQL storing submitted form data persistently.

The application will be deployed to a Linux virtual machine on Microsoft Azure using Docker Compose.

The delivery pipeline will use GitHub Actions to build Docker images, push them to Docker Hub, automate Semantic Versioning through Release Please and deploy approved releases to the production VM over SSH.

---

## 2.1 Tier Boundaries

### Frontend – Nginx

Responsibilities:

- Serve the FormFlow HTML, CSS and JavaScript files.
- Handle incoming HTTP requests on port 80.
- Proxy requests beginning with `/api` to the backend service.
- Act as the only publicly exposed application container.

Networking:

- Publishes host port 80.
- Communicates with the backend through the private Docker network.

### Backend – Node.js / Express

Responsibilities:

- Implement application business logic.
- Validate and process form submissions.
- Store submitted form data in PostgreSQL.
- Provide a `/health` endpoint for deployment verification.
- Provide a `/version` endpoint to identify the running application build.

Networking:

- Does not publish a host port.
- Accepts requests from Nginx through the private Docker network.
- Communicates with PostgreSQL through the private Docker network.

### Database – PostgreSQL

Responsibilities:

- Store submitted form data.
- Maintain application data independently of container recreation.
- Provide database availability to the backend.

Networking and persistence:

- Does not publish a host port.
- Is accessible only through the private Docker network.
- Uses a named Docker volume for persistent storage.

### Why separate the three tiers?

Separating the application into three containers provides:

1. Independent deployment and maintenance of each service.
2. Better isolation between public-facing and internal services.
3. Reduced attack surface by keeping the backend and database inaccessible directly from the public network.
4. Independent scaling and troubleshooting.
5. Persistent database storage independent of container lifecycle.

A frontend change should not require rebuilding or replacing the database container.

---

## 2.2 Versioning and Image Tagging Strategy

FormFlow will use two complementary version identification mechanisms:

1. Git short SHA for build identification.
2. Semantic Versioning (SemVer) for official application releases.

Release Please will automate Semantic Versioning based on Conventional Commits.

### A. Git SHA tagging – Build identification

Every successful image build triggered by a push to the `main` branch will receive a tag derived from the Git short SHA.

Example:

- `formflow-frontend:a1b2c3d`
- `formflow-backend:a1b2c3d`

The SHA identifies the exact Git commit from which the images were built.

These images will be pushed to Docker Hub.

The Git SHA tag provides traceability for individual builds, including builds that have not yet become official releases.

### B. Conventional Commits – Release information

All commits intended to influence automated release versioning will follow the Conventional Commits specification.

Examples:

- `feat: add form submission validation`
- `fix: correct database connection handling`
- `docs: update deployment documentation`
- `feat!: change form submission API response`

Release Please will interpret these commit messages to determine whether the next release requires a:

- MAJOR increment for breaking changes.
- MINOR increment for new backward-compatible features.
- PATCH increment for backward-compatible fixes.

Documentation-only and other non-release commits will not automatically increment the application version unless configured to do so.

### C. Release Please – Automated Semantic Versioning

Release Please will run through GitHub Actions and manage the release process.

The process will work as follows:

1. Developers push Conventional Commits to `main`.
2. GitHub Actions builds the frontend and backend images.
3. Images are tagged with the Git short SHA and pushed to Docker Hub.
4. Release Please analyses the commit history.
5. Release Please determines the appropriate next Semantic Version.
6. Release Please creates or updates a Release PR.
7. The Release PR contains the proposed version changes, changelog and release metadata.
8. The team reviews and approves the Release PR.
9. Merging the Release PR creates the corresponding Git tag and GitHub release.

The Release PR acts as a release approval gate. Version generation is automated; approval of the official release remains a deliberate human decision.

### D. Applying SemVer tags to Docker images

After the Release PR is merged and the GitHub release is created, a release workflow will:

1. Read the generated release tag (`vX.Y.Z`).
2. Identify the exact Git commit associated with that release.
3. Locate the existing SHA-tagged frontend and backend images built from that commit.
4. Apply the SemVer tag to those existing images.
5. Push the SemVer-tagged images to Docker Hub.

Example:

The SHA-built images:

- `formflow-frontend:a1b2c3d`
- `formflow-backend:a1b2c3d`

Will also receive the official release tags:

- `formflow-frontend:v1.2.0`
- `formflow-backend:v1.2.0`

Both tags for each component will reference the same image content.

The release workflow will verify the image digests before promoting the tags. It will not rebuild the application simply to create the SemVer tags.

This ensures that the images promoted for release are the exact images already built and tested for that Git commit.

### E. Production deployment strategy

Production deployment will be based on approved Semantic Version tags, not arbitrary Git SHA tags.

The complete production release and deployment workflow will be:

1. Build application images.
2. Tag images with the Git short SHA.
3. Push SHA-tagged images to Docker Hub.
4. Run Release Please to automate Semantic Versioning based on Conventional Commits.
5. Generate a Release PR containing the proposed version and changelog.
6. Review, approve and merge the Release PR to create the Git tag and GitHub release.
7. Identify the SHA-built images corresponding to the release commit.
8. Tag the corresponding images with the SemVer release tag (`vX.Y.Z`).
9. Push the SemVer-tagged images to Docker Hub.
10. Connect to the production VM through SSH.
11. Pull the selected SemVer image tags.
12. Deploy the application using Docker Compose.
13. Run post-deployment health checks.
14. Confirm the running build through the version endpoint.

Production deployment will be triggered only after the release images have been successfully promoted and verified.

### F. Identifying the live production version

The deployment process will write the selected `IMAGE_TAG` into the production `.env` file on the VM.

The backend will expose:

- `GET /api/version` – identifies the actual running application build, including its Git SHA and release version.
- Docker container metadata – identifies the image tag used for deployment.

The version endpoint will return build information baked into the backend image at build time.

The deployment configuration and application-reported build information will be compared to confirm that the expected release is running.

This provides independent verification of the deployed version.

### G. Rollback procedure

If a production deployment introduces a problem:

1. Identify the last known-good SemVer release from the deployment history or documented release records.
2. Trigger the manual rollback workflow in GitHub Actions or execute `./scripts/rollback.sh <tag>` directly on the VM.
3. The rollback script updates `IMAGE_TAG` to the selected known-good release tag.
4. Pull the corresponding immutable images from Docker Hub.
5. Recreate the application services using Docker Compose.
6. Verify the application's health endpoint.
7. Verify `/api/version` to confirm that the expected release is running.

If a new deployment fails its post-deployment verification, the deployment script will attempt to restore the previous known-good release automatically.

Old images and release tags must remain available in Docker Hub so that rollback does not depend on rebuilding old source code.

### H. Prohibited tagging practice

The `latest` tag will not be pushed or used for production deployment.

Every production deployment must reference an explicit SemVer release tag.

### Why this strategy?

The combination of Git SHA and SemVer provides two levels of version identification:

- Git SHA identifies the exact source commit used to build an image.
- SemVer identifies the official application release and communicates the significance of its changes.

Release Please automates release version calculation and changelog generation, while the Release PR provides a controlled approval process.

Promoting existing SHA-built images to SemVer tags ensures that production receives the exact images associated with the approved release.

Immutable, explicitly tagged images make it possible to identify, reproduce and restore a known-good deployment without relying on mutable tags.

---

## 2.3 Secrets Handling Plan

The application will use the following secrets and configuration values:

| Secret / Configuration  | Purpose                            | Storage                                         |
| ----------------------- | ---------------------------------- | ----------------------------------------------- |
| PostgreSQL username     | Database authentication            | VM `.env`                                       |
| PostgreSQL password     | Database authentication            | VM `.env`                                       |
| Database name           | Select application database        | VM `.env`                                       |
| Docker Hub username     | Registry authentication            | GitHub Actions Secret                           |
| Docker Hub access token | Push and pull image authentication | GitHub Actions Secret and VM Docker credentials |
| VM SSH private key      | Authenticate deployment connection | GitHub Actions Secret                           |
| VM public IP            | Identify deployment destination    | GitHub Actions Variable                         |

The application will not require third-party API keys in its initial implementation.

### Security rules

- No passwords, tokens or private keys will be hardcoded in Dockerfiles.
- No production secrets will be committed to GitHub.
- `.env` will be included in `.gitignore`.
- `.env.example` will contain placeholders only.
- The production `.env` file will be created directly on the VM with restricted permissions.
- GitHub Actions secrets will be used for CI/CD authentication.
- Docker Hub credentials on the VM will use a least-privilege access token.
- PostgreSQL will not be exposed to the public network.
- GitHub Actions will use protected secrets and controlled release/deployment permissions.

---

## 3. Deployment and Availability Decision

The application will run on one Azure Linux virtual machine using Docker Compose.

Nginx will be the only application service publishing a public port.

The production deployment process will be automated using GitHub Actions.

The pipeline will separate build, release and deployment responsibilities:

### Build stage

- Triggered by pushes to `main`.
- Build frontend and backend Docker images.
- Embed Git SHA build information.
- Tag images with the Git short SHA.
- Push SHA-tagged images to Docker Hub.

### Release stage

- Release Please analyses Conventional Commits.
- Determines the next Semantic Version.
- Creates or updates a Release PR.
- The team reviews and approves the Release PR.
- Merging the Release PR creates the Git tag and GitHub release.
- A release workflow promotes the existing SHA-built images to the corresponding SemVer tags.
- Image digests are verified before promotion is considered complete.

### Deployment stage

- Triggered after successful release image promotion.
- Connect to the production VM over SSH.
- Set the selected SemVer release tag in the VM's production `.env`.
- Pull the selected SemVer-tagged images.
- Deploy with Docker Compose.
- Perform post-deployment health and functional checks.
- Confirm the running build through `/api/version`.
- Attempt automatic recovery if deployment verification fails.

Production deployment must not proceed if release image promotion or verification fails.

### Health verification

A deployment will only be considered successful when:

1. The application responds successfully through its public HTTP endpoint.
2. The backend health endpoint confirms that its required dependencies are available.
3. The version endpoint reports the expected Git SHA and SemVer.
4. The running container images match the intended release.

### Rollback readiness

The deployment script will retain the previous known-good image tag and attempt automatic recovery if post-deployment verification fails.

---

## 4. Design Trade-offs

### Why no staging environment?

The client does not want to pay for a second full environment.

Instead, the design prioritizes immutable images, automated release management, deployment verification, traceability and fast rollback.

This reduces infrastructure costs while maintaining a controlled release process.

However, production health checks cannot guarantee that every application defect will be detected. The system will therefore also use functional API checks and a deliberate rollback test.

### Why Release Please?

Release Please automates Semantic Versioning and changelog generation from Conventional Commits.

This removes the need for developers to manually calculate release versions and reduces inconsistencies in release numbering.

The Release PR also provides a human approval point before a new official release is created.

### Why Docker Compose?

The application contains only three services and does not require a full container orchestration platform.

Docker Compose provides a simpler way to define service dependencies, networks, volumes and deployment configuration.

### Why only one public entry point?

Exposing only Nginx prevents direct external access to the backend and database, reducing the application's attack surface.

---

## 5. Final Design Principle

FormFlow prioritizes release traceability, controlled automation and recovery speed over maintaining a second production-like environment.

Every production deployment must use a specific SemVer release tag, originate from a traceable Git commit, undergo health verification and have a known recovery path.

Release Please automates version calculation and release preparation, while the Release PR provides a deliberate approval gate.

The objective is not simply to deploy an application that works, but to build a delivery system where the running version can be identified with certainty and a failed release can be recovered quickly.
