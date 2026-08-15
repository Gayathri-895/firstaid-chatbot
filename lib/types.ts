export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequestBody {
  userId: string;
  message: string;
  history: ChatMessage[];
}

export interface MemoryRecord {
  id: string;
  text: string;
  score?: number;
  createdAt: string;
}

export interface EmergencyCheckResult {
  isEmergency: boolean;
  matchedTerms: string[];
}

export interface UserProfile {
  conditions: string[];
  allergies: string[];
}
