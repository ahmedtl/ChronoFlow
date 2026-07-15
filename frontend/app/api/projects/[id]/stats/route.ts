import { proxyToBackend } from "@/services/backend-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return proxyToBackend(`/api/projects/${id}/stats`, { method: "GET" });
}
