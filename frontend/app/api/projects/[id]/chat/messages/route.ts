import { proxyToBackend } from "@/services/backend-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const before = new URL(request.url).searchParams.get("before");
  const query = before ? `?before=${encodeURIComponent(before)}` : "";
  return proxyToBackend(`/api/projects/${id}/chat/messages${query}`, {
    method: "GET",
  });
}
