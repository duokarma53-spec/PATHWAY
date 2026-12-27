"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, MessageSquare, Send, X } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: "ai" | "instant";
}

const STARTER_PROMPTS = [
  "Study destinations",
  "Services offered",
  "How to apply",
  "Office address",
];

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Hello — I'm Pathway's Student Helper. Ask about study destinations, services, application steps, or reaching our Dahod office.",
  mode: "instant",
};

export function StudentHelperWidget() {
  const [open, setOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, open, sending]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };

    const nextHistory = [...messages, userMsg].slice(-8).map((m) => ({
      role: m.role,
      content: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        mode?: "ai" | "instant";
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(
          data.error ||
            "Could not respond right now. Please message us on WhatsApp (+91 94091 61562)."
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply || "",
          mode: data.mode || "instant",
        },
      ]);
    } catch {
      setError("Network issue. Please check your connection or use /#enquiry.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating Liquid Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Student Helper"
          className="pw-helper-fab"
        >
          <span className="pw-helper-fab-icon" aria-hidden="true">
            <MessageSquare size={17} strokeWidth={1.9} />
          </span>
          <span className="pw-helper-fab-label">Student Helper</span>
        </button>
      )}

      {/* Pure Liquid Glass Chat Drawer */}
      {open && (
        <section
          role="dialog"
          aria-label="Student Helper chat"
          className="pw-helper-panel"
        >
          <header className="pw-helper-head">
            <div className="pw-helper-head-left">
              <div className="pw-helper-mark" aria-hidden="true">
                <MessageSquare size={16} strokeWidth={1.9} />
              </div>
              <div>
                <h2 className="pw-helper-title">Student Helper</h2>
                <p className="pw-helper-sub">Pathway Education · 24/7</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Student Helper"
              className="pw-helper-close"
            >
              <X size={16} />
            </button>
          </header>

          <div ref={listRef} className="pw-helper-body">
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.role === "user"
                    ? "pw-helper-bubble pw-helper-user"
                    : "pw-helper-bubble pw-helper-bot"
                }
              >
                <p className="pw-helper-text">{m.text}</p>
                {m.role === "assistant" && m.id !== "welcome" && (
                  <span className="pw-helper-tag">
                    {m.mode === "ai" ? "AI reply" : "Instant guide"}
                  </span>
                )}
              </div>
            ))}

            {sending && (
              <div className="pw-helper-bubble pw-helper-bot">
                <span className="pw-helper-typing" aria-label="Thinking">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
            )}

            {messages.length <= 2 && !sending && (
              <div className="pw-helper-chips">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="pw-helper-chip"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <p role="alert" className="pw-helper-err">
                {error}
              </p>
            )}
          </div>

          <footer className="pw-helper-foot">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="pw-helper-form"
            >
              <input
                type="text"
                value={input}
                maxLength={600}
                disabled={sending}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
                aria-label="Ask Student Helper"
                className="pw-helper-input"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length < 2}
                aria-label="Send message"
                className="pw-helper-send"
              >
                <Send size={15} />
              </button>
            </form>

            <div className="pw-helper-meta">
              <span>Avoid sharing passports or personal documents.</span>
              <Link
                href="/#enquiry"
                onClick={() => setOpen(false)}
                className="pw-helper-enquiry"
              >
                Enquiry form <ArrowUpRight size={12} />
              </Link>
            </div>
          </footer>
        </section>
      )}
    </>
  );
}
