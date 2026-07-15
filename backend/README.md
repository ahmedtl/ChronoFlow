# ChronoFlow Backend

This is the Spring Boot backend for ChronoFlow.

## Requirements

- Java 25
- Maven
- PostgreSQL

## Environment Variables

Before running the application, create a file named `.env` inside the `backend` directory.

You can copy the provided example:

```bash
cp .env.example .env
```

or create it manually.

Your `.env` file should have the following structure:

```env
DB_URL=jdbc:postgresql://localhost:5432/your_database
DB_USERNAME=your_username
DB_PASSWORD=your_password
FRONTEND_URL=http://localhost:3000
JWT_SECRET=your_jwt_secret
```

Replace the values with your own PostgreSQL database credentials and a secret key used to sign JWT tokens.

Optionally, you can override the JWT lifetime (defaults to 24 hours):

```env
JWT_EXPIRATION_MS=86400000
```

## Database

Create a PostgreSQL database before starting the application.

Example:

```text
Database name: chronoflow
```

## Install Dependencies

```bash
./mvnw clean install
```

or

```bash
mvn clean install
```

## Run the Application

Linux / macOS

```bash
./mvnw spring-boot:run
```

Windows

```bash
mvnw.cmd spring-boot:run
```

The backend will start on:

```
http://localhost:8080
```