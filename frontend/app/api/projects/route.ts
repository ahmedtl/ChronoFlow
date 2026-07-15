import { proxyToBackend } from "@/services/backend-proxy";

export async function GET() {
  return proxyToBackend("/api/projects", { method: "GET" });
}

export async function POST(request: Request) {
  return proxyToBackend("/api/projects", {
    method: "POST",
    body: await request.json(),
  });
}
