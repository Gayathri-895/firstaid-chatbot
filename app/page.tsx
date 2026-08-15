"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/types";

function getOrCreateUserId(): string {
  if (typeof window === "undefined") return "anonymous";
  const key = "firstaid_user_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(key, id);
  }
  return id;
}

interface DisplayMessage extends ChatMessage {
  isEmergency?: boolean;
}

export default function Home() {
  const [userId, setUserId] = useState<string>("");
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUserId(getOrCreateUserId());
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading]);

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || loading || !userId) return;

    const nextMessages: DisplayMessage[] = [
      ...messages,
      { role: "user", content: trimmed }
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content }))
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Request failed");
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply, isEmergency: data.isEmergency }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Sorry, something went wrong reaching the assistant. Please check that your API keys are configured, and try again."
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <p className="eyebrow">Home Care Assistant</p>
        <h1>First aid, talked through calmly</h1>
        <p>
          Describe what's happening and get step-by-step first aid or home
          care guidance, personalized to what you've shared before.
        </p>
        <div className="disclaimer-strip">
          Not a substitute for professional medical care. For any
          life-threatening emergency, call your local emergency number
          immediately.
        </div>
      </header>

      <div className="chat-scroll" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="empty-state">
            Try: "I cut my finger with a kitchen knife, how do I treat it?"
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg-row ${m.role}`}>
            <div
              className={`bubble ${m.role} ${m.isEmergency ? "emergency" : ""}`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="msg-row assistant">
            <div className="bubble assistant loading">Thinking…</div>
          </div>
        )}
      </div>

      <div className="composer">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendMessage();
          }}
          placeholder="Describe the injury or symptom…"
          disabled={loading}
        />
        <button onClick={sendMessage} disabled={loading || !input.trim()}>
          Send
        </button>
      </div>
    </div>
  );
}
