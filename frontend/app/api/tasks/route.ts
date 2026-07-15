import { proxyToBackend } from "@/services/backend-proxy";

export async function GET(request: Request) {
  const { search } = new URL(request.url);
  return proxyToBackend(`/api/tasks${search}`, { method: "GET" });
}

export async function POST(request: Request) {
  return proxyToBackend("/api/tasks", {
    method: "POST",
    body: await request.json(),
  });
}
