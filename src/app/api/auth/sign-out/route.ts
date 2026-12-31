import { endSession } from "../endSession";

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response("Forbidden.", { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  return endSession();
}
