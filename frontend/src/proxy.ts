import { NextResponse, type NextRequest } from "next/server";
import { workbenchState } from "@/server/operations/workbenches/store";

export async function proxy(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/");
  const api = segments[1] === "api";
  const key = segments[api ? 3 : 2];
  if (!key || !/^[a-z][a-z0-9-]{0,79}$/.test(key)) return NextResponse.next();

  let state: "enabled" | "beta" | "disabled" | "unavailable";
  try {
    state = await workbenchState(key);
  } catch {
    state = "unavailable";
  }

  if (api && (state === "disabled" || state === "unavailable")) {
    return NextResponse.json(
      { error: state === "disabled" ? "workbench_disabled" : "workbench_flags_unavailable", workbench: key },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headers = new Headers(request.headers);
  headers.set("x-gr-workbench-state", state);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/insights/:path*", "/api/insights/:path*"],
};
