/**
 * Serper.dev wraps Google Search results. Used here to pull recent,
 * general-purpose context (e.g. "is there a poison control hotline change",
 * "current CDC guidance on X") that a static model might not know.
 */
export async function searchWeb(query: string, numResults = 3): Promise<string[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return [];

  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ q: query, num: numResults })
    });

    if (!res.ok) return [];

    const data = await res.json();
    const organic = (data.organic || []) as { title: string; snippet: string }[];
    return organic
      .slice(0, numResults)
      .map((r) => `${r.title}: ${r.snippet}`)
      .filter(Boolean);
  } catch {
    // Real-time lookups are best-effort context, not a hard dependency.
    return [];
  }
}
