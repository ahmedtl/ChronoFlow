import { proxyToBackend } from "@/services/backend-proxy";

export async function GET() {
  return proxyToBackend("/api/notifications", { method: "GET" });
}
