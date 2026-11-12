import { timingSafeEqual } from "crypto";

const HEADER = "x-clarity-token";

export function unauthorizedResponse(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

/** Returns null if authorized; otherwise a 401 Response. */
export function requireProxyToken(req: Request): Response | null {
  const expected = process.env.CLARITY_PROXY_TOKEN?.trim();
  if (!expected) {
    return Response.json({ error: "Proxy token not configured" }, { status: 500 });
  }

  const got = req.headers.get(HEADER)?.trim() ?? "";
  if (got.length === 0 || got.length !== expected.length) {
    return unauthorizedResponse();
  }

  try {
    const a = Buffer.from(got, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (!timingSafeEqual(a, b)) {
      return unauthorizedResponse();
    }
  } catch {
    return unauthorizedResponse();
  }

  return null;
}
