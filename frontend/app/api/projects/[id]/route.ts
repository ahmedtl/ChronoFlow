import { proxyToBackend } from "@/services/backend-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = await params;
  return proxyToBackend(`/api/projects/${id}`, {
    method: "PUT",
    body: await request.json(),
  });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return proxyToBackend(`/api/projects/${id}`, { method: "DELETE" });
}
