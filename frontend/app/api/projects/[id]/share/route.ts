import { proxyToBackend } from "@/services/backend-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  return proxyToBackend(`/api/projects/${id}/share`, {
    method: "POST",
    body: await request.json(),
  });
}
