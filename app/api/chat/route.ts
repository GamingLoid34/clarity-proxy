import Anthropic, { APIError } from "@anthropic-ai/sdk";
import { MENTOR_MODEL } from "@/lib/ai/models";
import { requireProxyToken } from "@/lib/proxy-auth";
import { MENTOR_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { upstreamErrorPayload } from "@/lib/upstream-error";

export const runtime = "nodejs";
export const maxDuration = 60;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequest = {
  messages: ChatMessage[];
};

function parseMessages(raw: unknown): ChatMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }
  const out: ChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return null;
    }
    const role = (item as ChatMessage).role;
    const content = typeof (item as ChatMessage).content === "string" ? (item as ChatMessage).content.trim() : "";
    if ((role !== "user" && role !== "assistant") || !content) {
      return null;
    }
    out.push({ role, content });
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

  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return Response.json({ error: "Ogiltig JSON." }, { status: 400 });
  }

  const messages = parseMessages(body.messages);
  if (!messages) {
    return Response.json({ error: "Ogiltig meddelandelista." }, { status: 400 });
  }

  const anthropic = new Anthropic({ apiKey });

  try {
    const completion = await anthropic.messages.create({
      model: MENTOR_MODEL,
      max_tokens: 8192,
      system: MENTOR_SYSTEM_PROMPT,
      messages,
    });

    const block = completion.content[0];
    if (!block || block.type !== "text") {
      return Response.json({ error: "Tomt svar från modellen." }, { status: 502 });
    }

    return Response.json({ content: block.text });
  } catch (err) {
    if (err instanceof APIError) {
      const { error, status } = upstreamErrorPayload(err);
      return Response.json({ error }, { status: status >= 400 && status < 600 ? status : 502 });
    }
    const { error, status } = upstreamErrorPayload(err);
    return Response.json({ error }, { status });
  }
}
