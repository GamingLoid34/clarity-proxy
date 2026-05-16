# Clarity proxy

Statslös HTTP-proxy mellan Clarity Android-appen och Anthropic. Lagrar inget samtalsinnehåll.

## Miljövariabler

Kopiera `.env.example` till `.env.local` (lokal utveckling) eller sätt i Vercel:

| Variabel | Beskrivning |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Anthropic API-nyckel (endast på servern) |
| `CLARITY_PROXY_TOKEN` | Shared secret; skickas i headern `X-Clarity-Token` |

## Lokal utveckling

```bash
npm install
cp .env.example .env.local
# Fyll i ANTHROPIC_API_KEY och CLARITY_PROXY_TOKEN
npm run dev
```

Servern körs på [http://localhost:3000](http://localhost:3000).

## Deploy (Vercel)

1. Skapa ett nytt Vercel-projekt från detta repo.
2. Sätt `ANTHROPIC_API_KEY` och `CLARITY_PROXY_TOKEN` under Environment Variables.
3. Deploy. Inga native-beroenden — ren Next.js API.

**Körtid:** `maxDuration` är satt till **60 sekunder** per route (`vercel.json` + `export const maxDuration = 60` i route-filerna). Det räcker för icke-streamande mentor-svar på Hobby/Pro standard. På Vercel Pro kan du höja till 300 i `vercel.json` om svar regelbundet når taket.

## API

Alla anrop kräver header:

```
X-Clarity-Token: <samma värde som CLARITY_PROXY_TOKEN>
```

Modellval sker endast i proxyn (`lib/ai/models.ts`). Klienten skickar aldrig modellnamn.

### POST /api/chat

Hela samtalshistoriken skickas varje gång. Svar returneras samlat (icke-streamande).

```bash
curl -s -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -H "X-Clarity-Token: YOUR_TOKEN" \
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"Jag ska ge svår feedback till Anna imorgon.\"}]}"
```

Exempelsvar:

```json
{ "content": "..." }
```

### POST /api/enrich

Titel, kategori och personförslag efter första utbytet (Haiku).

```bash
curl -s -X POST http://localhost:3000/api/enrich \
  -H "Content-Type: application/json" \
  -H "X-Clarity-Token: YOUR_TOKEN" \
  -d "{\"userMessage\":\"Jag ska ge feedback till Anna.\",\"assistantMessage\":\"Vad är din största oro?\",\"categories\":[\"Feedback\",\"Konflikt\"],\"people\":[{\"id\":1,\"name\":\"Anna\"}]}"
```

Exempelsvar:

```json
{
  "title": "Svår feedback till Anna",
  "categoryName": "Feedback",
  "personIds": [1]
}
```

Ogiltig eller saknad token → `401` utan anrop till Anthropic.
