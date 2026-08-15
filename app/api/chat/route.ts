import { NextRequest, NextResponse } from "next/server";
import { generateChatResponse } from "@/lib/gemini";
import { retrieveMemory, storeMemory } from "@/lib/pinecone";
import { searchWeb } from "@/lib/serper";
import { getMedicalReference } from "@/lib/mediawiki";
import { checkForEmergency, EMERGENCY_DISCLAIMER } from "@/lib/tools";
import type { ChatRequestBody } from "@/lib/types";

export const runtime = "nodejs";

const BASE_SYSTEM_PROMPT = `You are a first aid and home care assistant. You help users with:
- Minor injury procedures (cuts, burns, sprains, bruises)
- General home care and comfort measures for common ailments
- Recognizing when something needs professional medical attention

Rules you must always follow:
1. You are not a doctor and cannot diagnose conditions. Say so when relevant.
2. For anything that could be serious or life-threatening, tell the user to
   contact emergency services or a doctor rather than relying on home care.
3. Personalize advice using the user's known conditions/allergies if provided,
   and never suggest a remedy that conflicts with a stated allergy.
4. Be calm, clear, and practical. Use short steps for procedures.
5. If reference material is provided below, ground your answer in it, but
   don't just restate it — apply it to the user's specific situation.`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatRequestBody;
    const { userId, message, history } = body;

    if (!userId || !message) {
      return NextResponse.json(
        { error: "userId and message are required" },
        { status: 400 }
      );
    }

    // 1. Safety check first — this can short-circuit everything else.
    const emergency = checkForEmergency(message);

    // 2. Pull relevant long-term memory (conditions, allergies, past visits)
    //    for this specific user. Memory calls degrade gracefully if
    //    Pinecone isn't configured yet, so local testing works without it.
    let memoryContext = "";
    try {
      const memories = await retrieveMemory(userId, message);
      if (memories.length > 0) {
        memoryContext = memories.map((m) => `- ${m.text}`).join("\n");
      }
    } catch (err) {
      console.warn("Memory retrieval skipped:", (err as Error).message);
    }

    // 3. Optional real-time / reference grounding. Best-effort — if the
    //    API keys aren't set, these just return empty and the model
    //    answers from its own knowledge.
    const [webResults, reference] = await Promise.all([
      searchWeb(message).catch(() => []),
      getMedicalReference(message.split(" ").slice(0, 4).join(" ")).catch(() => null)
    ]);

    const contextBlocks = [
      memoryContext && `Known user history:\n${memoryContext}`,
      webResults.length > 0 && `Recent web context:\n${webResults.join("\n")}`,
      reference && `Reference summary:\n${reference}`,
      emergency.isEmergency &&
        `SAFETY FLAG: the user's message matched possible emergency terms (${emergency.matchedTerms.join(
          ", "
        )}). Lead your response with a clear instruction to contact emergency services.`
    ]
      .filter(Boolean)
      .join("\n\n");

    const systemPrompt = contextBlocks
      ? `${BASE_SYSTEM_PROMPT}\n\n---\nContext for this turn:\n${contextBlocks}`
      : BASE_SYSTEM_PROMPT;

    // 4. Generate the response.
    const reply = await generateChatResponse({
      systemPrompt,
      history: history || [],
      userMessage: message
    });

    const finalReply = emergency.isEmergency
      ? `${EMERGENCY_DISCLAIMER}\n\n${reply}`
      : reply;

    // 5. Persist anything worth remembering for next time. Kept best-effort
    //    so a missing Pinecone key never breaks the chat itself.
    storeMemory(userId, `User said: "${message}"`).catch((err) =>
      console.warn("Memory store skipped:", (err as Error).message)
    );

    return NextResponse.json({
      reply: finalReply,
      isEmergency: emergency.isEmergency
    });
  } catch (err) {
    console.error("Chat route error:", err);
    return NextResponse.json(
      { error: (err as Error).message || "Something went wrong" },
      { status: 500 }
    );
  }
}
