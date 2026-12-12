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

The pipeline is implemented in a single GitHub Actions workflow (`deploy.yml`) with two execution paths:

**1. Automated Deployment**

A push to the `main` branch triggers:

1. **Semantic Release:** Analyzes commits, determines the next version and publishes a GitHub Release.
2. **Build & Push:** Builds frontend and backend images and pushes version-tagged images to Docker Hub.
3. **Deploy:** Pulls the release images and updates the application on the Azure VM using Docker Compose.

**2. Manual Rollback**

The same workflow supports on-demand rollback through `workflow_dispatch`.

- A target release version is provided through the `target_version` input.
- GitHub Actions connects to the Azure VM over SSH.
- The existing frontend and backend images for the selected version are pulled from Docker Hub.
- Docker Compose redeploys the application using the selected image tag.
- Health checks verify that the restored application is operational.

Rollback does not trigger Semantic Release or rebuild images. It reuses previously published release images.

Both deployment and rollback share a concurrency group to prevent simultaneous changes to the production environment.

## Deployment

The production application runs on an Azure Linux VM.

- **Frontend:** Exposed on port `80`.
- **Backend:** Application port `5000` (internal container network).
- **Database:** PostgreSQL on port `5432` (internal container network).

## Current Release

**Version:** `v1.2.0`

Both frontend and backend images are tagged with the release version.