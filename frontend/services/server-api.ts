/**
 * Base URL the Next.js server (Server Components and Route Handlers) uses to
 * reach the Spring Boot backend.
 *
 * This is deliberately separate from `NEXT_PUBLIC_API_URL`: the browser and the
 * Next.js server can sit on different networks. In Docker, the browser reaches
 * the backend through the host-published port (`NEXT_PUBLIC_API_URL`, e.g.
 * `http://localhost:8080`), while the frontend container reaches it over the
 * Docker network by service name (`INTERNAL_API_URL`, e.g. `http://backend:8080`).
 *
 * It falls back to `NEXT_PUBLIC_API_URL` and then localhost, so local
 * development (where both are the same host) is unchanged.
 */
export const SERVER_API_URL =
  process.env.INTERNAL_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8080";
