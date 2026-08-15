import { Pinecone } from "@pinecone-database/pinecone";
import { v4 as uuidv4 } from "uuid";
import { embedText } from "./gemini";
import type { MemoryRecord } from "./types";

let client: Pinecone | null = null;

function getClient() {
  if (!client) {
    const apiKey = process.env.PINECONE_API_KEY;
    if (!apiKey) {
      throw new Error(
        "PINECONE_API_KEY is not set. Add it in your Vercel project's Environment Variables."
      );
    }
    client = new Pinecone({ apiKey });
  }
  return client;
}

function getIndex() {
  const indexName = process.env.PINECONE_INDEX || "firstaid-memory";
  return getClient().index(indexName);
}

/**
 * Stores a fact about the user (symptom mentioned, condition, allergy, past
 * incident) as a vector namespaced by userId so each user's history stays
 * isolated. Call this after each turn with anything worth remembering.
 */
export async function storeMemory(userId: string, text: string): Promise<void> {
  const embedding = await embedText(text);
  const index = getIndex();
  await index.namespace(userId).upsert([
    {
      id: uuidv4(),
      values: embedding,
      metadata: {
        text,
        createdAt: new Date().toISOString()
      }
    }
  ]);
}

/**
 * Retrieves the most relevant past memories for the current message, so the
 * model can personalize advice (e.g. "you mentioned a shellfish allergy").
 */
export async function retrieveMemory(
  userId: string,
  queryText: string,
  topK = 5
): Promise<MemoryRecord[]> {
  const embedding = await embedText(queryText);
  const index = getIndex();
  const result = await index.namespace(userId).query({
    vector: embedding,
    topK,
    includeMetadata: true
  });

  return (result.matches || []).map((match) => ({
    id: match.id,
    text: (match.metadata?.text as string) || "",
    score: match.score,
    createdAt: (match.metadata?.createdAt as string) || ""
  }));
}

/** Lists everything stored for a user (used by the transparency/reset UI). */
export async function listMemory(userId: string): Promise<MemoryRecord[]> {
  // Pinecone has no native "list all" for a namespace by metadata alone,
  // so we approximate with a broad query. For production, mirror records
  // in a small Postgres/SQLite table if a full listing UI is needed.
  return retrieveMemory(userId, "medical history conditions allergies incidents", 50);
}

/** Deletes all stored memory for a user (e.g. "forget me" request). */
export async function clearMemory(userId: string): Promise<void> {
  const index = getIndex();
  await index.namespace(userId).deleteAll();
}
