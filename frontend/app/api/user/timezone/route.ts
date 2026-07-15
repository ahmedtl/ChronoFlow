import { proxyToBackend } from "@/services/backend-proxy";

export async function PUT(request: Request) {
  return proxyToBackend("/api/users/me/timezone", {
    method: "PUT",
    body: await request.json(),
  });
}
