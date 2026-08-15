/**
 * Pulls a short reference summary from Wikipedia's MediaWiki API for a
 * medical topic (e.g. "burn", "sprained ankle") to ground the model's
 * general first-aid explanations. This is background reference material,
 * not a substitute for professional medical guidance.
 */
export async function getMedicalReference(topic: string): Promise<string | null> {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topic
    )}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "FirstAidHomeCareChatbot/1.0" }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.extract || null;
  } catch {
    return null;
  }
}
