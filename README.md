# ChronoFlow

ChronoFlow is a full-stack web application for time tracking and project management. It enables users to organize projects, track tasks, collaborate through shared projects, and generate reports of their work.

## Tech Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend
- Spring Boot
- Spring Security
- Spring Data JPA
- PostgreSQL

## Project Structure

```text
.
├── frontend/   # Next.js 
├── backend/    # Spring Boot 
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd chronoflow
```

### 2. Configure the backend

Follow the instructions in `backend/README.md`.

### 3. Start the backend

```bash
cd backend
./mvnw spring-boot:run
```

or on Windows

```bash
mvnw.cmd spring-boot:run
```

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

The application will be available at:

- Frontend: http://localhost:3000
- Backend: http://localhost:8080

## Running with Docker

The entire stack (PostgreSQL, backend, frontend) can be run with Docker Compose —
no local Java, Node, or PostgreSQL installation required.

### Prerequisites

- Docker Engine 20.10+ and the Docker Compose plugin (Docker Desktop includes both).

### Configure

```bash
cp .env.example .env
```

Edit `.env` and set a strong `POSTGRES_PASSWORD` and `JWT_SECRET` — the file
ships with safe placeholder values only. The stack also runs with the built-in
defaults if you skip this step.

### Start

```bash
docker compose up --build
```

This builds the images and starts all three services. Compose waits for each
service to become healthy before starting the next: **database → backend →
frontend**. Then open http://localhost:3000.

### Services and ports

| Service  | URL / Port              | Notes                                |
| -------- | ----------------------- | ------------------------------------ |
| Frontend | http://localhost:3000   | Next.js production build             |
| Backend  | http://localhost:8080   | Spring Boot REST API + WebSocket     |
| Database | not published (internal) | PostgreSQL, reachable only in-network |

### Stop

```bash
docker compose down        # stop and remove containers (keeps the database volume)
```

### Reset the database

Data is stored in the `db-data` volume and survives restarts. To wipe it:

```bash
docker compose down -v     # also removes the db-data volume
```

> Local development (running the backend and frontend directly, as above) is
> independent of Docker and continues to work unchanged.

## Testing

The project has unit, integration, and end-to-end (system) tests, with a
minimum **90% line-coverage** gate on both sides.

### Backend (JUnit 5 + Spring Boot Test, coverage via JaCoCo)

```bash
cd backend
./mvnw test        # run unit + integration tests
./mvnw verify      # run tests and fail if line coverage < 90%
```

The HTML coverage report is written to `backend/target/site/jacoco/index.html`.
Tests use an in-memory H2 database (the `test` profile), so no PostgreSQL is
required.

### Frontend (Jest + React Testing Library)

```bash
cd frontend
npm test               # unit + integration tests
npm run test:coverage  # enforce the 90% coverage thresholds
```

### End-to-end / system tests (Playwright)

E2E tests drive a real Chromium browser against the full stack. Playwright
starts both servers itself — the backend on the `test` profile (H2) via
`spring-boot:test-run` and the production Next.js build — so no external
database or `.env` is needed.

```bash
cd frontend
npx playwright install chromium   # once, to download the browser
npm run test:e2e                  # register/login, projects, timer,
                                  # dashboard, notifications, chat
npm run test:e2e:report           # open the last HTML report
```

The workflows covered: authentication (register + login), projects
(create / open / share), tasks (start & stop timer, verify tracked time),
the dashboard (statistics and activity), notifications, and shared-project
chat.