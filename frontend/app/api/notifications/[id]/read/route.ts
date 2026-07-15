import { proxyToBackend } from "@/services/backend-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return proxyToBackend(`/api/notifications/${id}/read`, { method: "PUT" });
}
