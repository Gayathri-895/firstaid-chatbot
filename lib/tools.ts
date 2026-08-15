import type { EmergencyCheckResult } from "./types";

/**
 * Keyword-based emergency triage. This is intentionally conservative (a
 * "smoke detector," not a diagnosis): if there's any plausible sign of a
 * life-threatening situation, the chatbot should tell the user to contact
 * local emergency services immediately rather than continue with home-care
 * chat. Expand this list, or swap in a classifier, as needed.
 */
const EMERGENCY_TERMS = [
  "not breathing",
  "no pulse",
  "unconscious",
  "unresponsive",
  "severe bleeding",
  "won't stop bleeding",
  "chest pain",
  "difficulty breathing",
  "can't breathe",
  "stroke",
  "seizure",
  "anaphylaxis",
  "throat closing",
  "overdose",
  "suicidal",
  "poisoning",
  "heart attack",
  "choking"
];

export function checkForEmergency(message: string): EmergencyCheckResult {
  const lower = message.toLowerCase();
  const matchedTerms = EMERGENCY_TERMS.filter((term) => lower.includes(term));
  return { isEmergency: matchedTerms.length > 0, matchedTerms };
}

/**
 * Filters out home-remedy suggestions that conflict with a user's stated
 * allergies (e.g. don't suggest a honey-based remedy to someone with a
 * noted bee-product allergy). This runs on the model's draft suggestions,
 * not as a substitute for the model's own judgment.
 */
export function filterRemediesByAllergy(
  remedies: string[],
  allergies: string[]
): string[] {
  if (allergies.length === 0) return remedies;
  const lowerAllergies = allergies.map((a) => a.toLowerCase());
  return remedies.filter(
    (remedy) => !lowerAllergies.some((a) => remedy.toLowerCase().includes(a))
  );
}

export const EMERGENCY_DISCLAIMER =
  "This sounds like it could be a medical emergency. Please call your local emergency number (e.g. 911 in the US, 112 in the EU, 108 in India) or go to the nearest emergency room right away. I can stay with you and share general guidance while you get help, but I can't replace emergency responders.";
