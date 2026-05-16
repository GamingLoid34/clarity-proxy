import Anthropic from "@anthropic-ai/sdk";
import { TITLE_MODEL } from "@/lib/ai/models";
import { parseSuggestedPersonIds } from "@/lib/parse-suggested-person-ids";
import { sanitizeGeneratedTitle } from "@/lib/sanitize-title";

export type EnrichPersonInput = { id: number; name: string };

export type EnrichInput = {
  userMessage: string;
  assistantMessage: string;
  categories: string[];
  people: EnrichPersonInput[];
};

export type EnrichResult = {
  title: string;
  categoryName: string | null;
  personIds: number[];
};

function matchSuggestedCategoryName(reply: string, categoryNames: string[]): string | null {
  const line = (reply.split("\n").find((l) => l.trim().length > 0) ?? reply).trim();
  const lower = line.toLowerCase();
  if (!line || lower === "ingen" || lower === "none" || lower === "nej") {
    return null;
  }
  for (const name of categoryNames) {
    if (name.trim().toLowerCase() === lower) {
      return name;
    }
  }
  return null;
}

function textFromCompletion(content: { type: string; text?: string }[]): string | null {
  const block = content[0];
  if (!block || block.type !== "text") {
    return null;
  }
  return block.text ?? null;
}

export async function runEnrich(apiKey: string, input: EnrichInput): Promise<EnrichResult> {
  const anthropic = new Anthropic({ apiKey });
  const { userMessage, assistantMessage, categories, people } = input;

  const titleCompletion = await anthropic.messages.create({
    model: TITLE_MODEL,
    max_tokens: 64,
    temperature: 0.2,
    messages: [
      {
        role: "user",
        content: `Skapa exakt en titelrad på svenska (högst ~6 ord) för detta samtal mellan chef och mentor.

Format: ren löptext — inga markdown-tecken (#, *, _, listor), inga rubriktecken, inga citattecken runt titeln, ingen fetstil/kursiv. Svara bara med själva titeln, inget annat.

Chef: ${userMessage}

Mentor: ${assistantMessage}`,
      },
    ],
  });

  const rawTitle = textFromCompletion(titleCompletion.content);
  const title = rawTitle ? sanitizeGeneratedTitle(rawTitle) : "";
  if (!title) {
    throw new Error("Kunde inte generera titel.");
  }

  let categoryName: string | null = null;
  if (categories.length > 0) {
    const list = categories.map((c) => `- ${c}`).join("\n");
    const catCompletion = await anthropic.messages.create({
      model: TITLE_MODEL,
      max_tokens: 32,
      temperature: 0,
      messages: [
        {
          role: "user",
          content: `Du ska välja högst en kategori för detta samtal mellan chef och mentor. Använd bara namn från listan — hitta inte på nya.

Tillgängliga kategorier (exakt stavning):
${list}

Om ingen kategori passar, svara exakt: INGEN
Om en passar, svara exakt med kategorinamnet på en enda rad, inget annat.

Chef: ${userMessage}

Mentor: ${assistantMessage}`,
        },
      ],
    });
    const catText = textFromCompletion(catCompletion.content);
    if (catText) {
      categoryName = matchSuggestedCategoryName(catText, categories);
    }
  }

  let personIds: number[] = [];
  if (people.length > 0) {
    const list = people.map((p) => `${p.id}: ${p.name}`).join("\n");
    const validIds = new Set(people.map((p) => p.id));
    const peopleCompletion = await anthropic.messages.create({
      model: TITLE_MODEL,
      max_tokens: 64,
      temperature: 0,
      messages: [
        {
          role: "user",
          content: `Du ska identifiera vilka personer från listan som nämns eller är tydligt relevanta i detta samtal mellan chef och mentor. Använd bara id:n från listan — hitta inte på nya personer.

Tillgängliga personer (id: namn):
${list}

Om ingen person från listan passar, svara exakt: INGEN
Om en eller flera passar, svara med deras numeriska id, separerade med komma på en rad (t.ex. 2,5). Inget annat.

Chef: ${userMessage}

Mentor: ${assistantMessage}`,
        },
      ],
    });
    const peopleText = textFromCompletion(peopleCompletion.content);
    if (peopleText) {
      const line = (peopleText.split("\n").find((l) => l.trim().length > 0) ?? peopleText).trim();
      const lower = line.toLowerCase();
      if (line && lower !== "ingen" && lower !== "none" && lower !== "nej") {
        personIds = parseSuggestedPersonIds(line, validIds);
      }
    }
  }

  return { title, categoryName, personIds };
}
