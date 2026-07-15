import { proxyToBackend } from "@/services/backend-proxy";

export async function GET(request: Request) {
  const timeZone = new URL(request.url).searchParams.get("timeZone");
  const query = timeZone ? `?timeZone=${encodeURIComponent(timeZone)}` : "";
  return proxyToBackend(`/api/dashboard/activity${query}`, { method: "GET" });
}
