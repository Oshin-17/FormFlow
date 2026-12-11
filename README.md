# FormFlow

FormFlow is a containerized web application deployed to Microsoft Azure using an automated CI/CD pipeline.

## Architecture

- **Frontend & Backend:** Independently containerized application services.
- **Database:** PostgreSQL 16.
- **Containerization:** Docker.
- **Orchestration:** Docker Compose.
- **Hosting:** Azure Linux Virtual Machine.
- **Container Registry:** Docker Hub.
- **CI/CD:** GitHub Actions.
- **Release Management:** Semantic Release (automated SemVer versioning).

## CI/CD Pipeline

A push to the `main` branch triggers the automated pipeline:

1. **Semantic Release:** Analyzes commits, determines the next version and publishes a GitHub Release.
2. **Build:** Builds and pushes versioned frontend and backend images to Docker Hub.
3. **Deploy:** Pulls the release images and updates the application on the Azure VM using Docker Compose.

## Deployment

The production application runs on an Azure Linux VM.

- Frontend: Exposed on port `80`.
- Backend: Application port `5000`.
- Database: PostgreSQL on port `5432` (internal container network).

## Current Release

**Version:** `v1.0.3`

Both frontend and backend images are tagged with the release version.

