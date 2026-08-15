# First Aid & Home Care Chatbot

An AI chatbot that gives personalized first aid and home care guidance,
remembers a user's medical context across sessions, and grounds its answers
with real-time web and reference lookups.

https://gfgbq-team-alpha-1.vercel.app/

## Stack

| Piece | Tech | Role |
|---|---|---|
| Frontend | Next.js 14 (App Router) | Chat UI, deployed on Vercel |
| Reasoning | Google Gemini (`gemini-2.0-flash`) | Response generation |
| Long-term memory | Pinecone + Gemini embeddings (`text-embedding-004`) | Per-user vector memory, namespaced by `userId` |
| Real-time grounding | Serper.dev | Recent web context |
| Reference grounding | Wikipedia (MediaWiki REST API) | Background summaries for topics mentioned |
| Safety tooling | Custom keyword triage (`lib/tools.ts`) | Flags possible emergencies, filters remedies against stated allergies |

### A note on Agno

The original spec named [Agno](https://github.com/agno-agi/agno) for
orchestration — it's a **Python** agent framework, so it can't run inside a
Next.js/Vercel serverless function directly. This build reimplements the same
orchestration pattern (retrieve memory → check safety → gather grounding →
generate → persist memory) in TypeScript inside `app/api/chat/route.ts`, which
is the standard approach for an all-JS/Vercel deployment. If you specifically
need Agno's Python runtime, you'd run it as a separate FastAPI service (e.g.
on Render/Fly.io) and call it from this Next.js app — happy to scaffold that
split version instead if you'd rather keep Agno in the loop.

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in your API keys
npm run dev
```

Open http://localhost:3000.

The app degrades gracefully: if `PINECONE_API_KEY` or `SERPER_API_KEY` are
missing, those features are silently skipped rather than crashing the chat —
only `GEMINI_API_KEY` is required to get a response.

## Getting API keys

- **Gemini**: https://aistudio.google.com/apikey (free tier available)
- **Pinecone**: https://app.pinecone.io — create an index named
  `firstaid-memory` with **dimension 768** and metric **cosine** (this
  matches Gemini's `text-embedding-004` output size)
- **Serper**: https://serper.dev (optional, has a free tier)

## Deploying to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New Project** → import the repo → framework preset
   auto-detects Next.js.
3. Under **Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `PINECONE_API_KEY`
   - `PINECONE_INDEX` (e.g. `firstaid-memory`)
   - `SERPER_API_KEY` (optional)
4. Deploy. No other config needed — `vercel.json` already sets the chat
   route's function timeout to 30s to give Gemini + Pinecone + Serper calls
   room to finish.

Or via CLI from this folder:

```bash
npm i -g vercel
vercel
vercel env add GEMINI_API_KEY
vercel env add PINECONE_API_KEY
vercel env add PINECONE_INDEX
vercel env add SERPER_API_KEY
vercel --prod
```

## How the pieces fit together (`app/api/chat/route.ts`)

1. **Safety check** — the incoming message is scanned for emergency
   keywords (`lib/tools.ts`). If matched, the response is prefixed with a
   clear instruction to contact emergency services.
2. **Memory retrieval** — the message is embedded and used to query
   Pinecone's `userId` namespace for relevant past context (conditions,
   allergies, prior incidents).
3. **Grounding** — Serper adds recent web context; MediaWiki adds a
   reference summary for the topic.
4. **Generation** — everything above is folded into a system prompt sent to
   Gemini along with the running chat history.
5. **Memory write** — the turn is embedded and stored back into Pinecone so
   future sessions can recall it.

`app/api/memory/route.ts` exposes `GET`/`DELETE` for a given `userId` so you
can inspect or wipe what's been remembered (useful for a "forget my data"
control in a real product).

## Extending it

- Swap the keyword-based emergency check for a small classifier if you want
  better recall on ambiguous phrasing.
- Add a structured `UserProfile` (conditions/allergies) captured once at
  onboarding instead of inferring it purely from chat turns.
- Mirror Pinecone writes into a lightweight SQL table if you need a true
  "list everything stored" view — Pinecone alone doesn't support that
  efficiently at scale.
