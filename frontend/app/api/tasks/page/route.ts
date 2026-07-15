import { proxyToBackend } from "@/services/backend-proxy";

export async function GET(request: Request) {
  const { search } = new URL(request.url);
  return proxyToBackend(`/api/tasks/page${search}`, { method: "GET" });
}
