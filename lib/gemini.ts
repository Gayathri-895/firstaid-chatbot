import { GoogleGenerativeAI } from "@google/generative-ai";

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it in your Vercel project's Environment Variables."
    );
  }
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Embeds a piece of text using Gemini's embedding model.
 * Used both to store long-term memory in Pinecone and to query it later.
 */
export async function embedText(text: string): Promise<number[]> {
  const client = getClient();
  const model = client.getGenerativeModel({ model: "text-embedding-004" });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

/**
 * Generates a chat response grounded in a system prompt (which includes
 * retrieved memory + real-time context) and the running conversation.
 */
export async function generateChatResponse(params: {
  systemPrompt: string;
  history: { role: "user" | "assistant"; content: string }[];
  userMessage: string;
}): Promise<string> {
  const client = getClient();
  const model = client.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: params.systemPrompt
  });

  const chat = model.startChat({
    history: params.history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }))
  });

  const result = await chat.sendMessage(params.userMessage);
  return result.response.text();
}
