import { runEnrich, type EnrichInput, type EnrichPersonInput } from "@/lib/enrich";
import { requireProxyToken } from "@/lib/proxy-auth";
import { upstreamErrorPayload } from "@/lib/upstream-error";

export const runtime = "nodejs";
export const maxDuration = 60;

type EnrichRequest = {
  userMessage: string;
  assistantMessage: string;
  categories: string[];
  people: EnrichPersonInput[];
};

function parseCategories(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((c): c is string => typeof c === "string" && c.trim().length > 0).map((c) => c.trim());
}

function parsePeople(raw: unknown): EnrichPersonInput[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: EnrichPersonInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const id = Number((item as EnrichPersonInput).id);
    const name = typeof (item as EnrichPersonInput).name === "string" ? (item as EnrichPersonInput).name.trim() : "";
    if (Number.isFinite(id) && id > 0 && name) {
      out.push({ id, name });
    }
  }
  return out;
}

export async function POST(req: Request) {
  const auth = requireProxyToken(req);
  if (auth) {
    return auth;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return Response.json({ error: "Saknar ANTHROPIC_API_KEY." }, { status: 500 });
  }

  let body: EnrichRequest;
  try {
    body = (await req.json()) as EnrichRequest;
  } catch {
    return Response.json({ error: "Ogiltig JSON." }, { status: 400 });
  }

  const userMessage = typeof body.userMessage === "string" ? body.userMessage.trim() : "";
  const assistantMessage = typeof body.assistantMessage === "string" ? body.assistantMessage.trim() : "";
  if (!userMessage || !assistantMessage) {
    return Response.json({ error: "userMessage och assistantMessage krävs." }, { status: 400 });
  }

  const input: EnrichInput = {
    userMessage,
    assistantMessage,
    categories: parseCategories(body.categories),
    people: parsePeople(body.people),
  };

  try {
    const result = await runEnrich(apiKey, input);
    return Response.json(result);
  } catch (err) {
    const { error, status } = upstreamErrorPayload(err);
    return Response.json({ error }, { status: status >= 400 && status < 600 ? status : 502 });
  }
}
