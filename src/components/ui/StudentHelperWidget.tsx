"use client";

import React from "react";
import {
  ChevronRight,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Minus,
  Plane,
  Send,
  X,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: "ai" | "instant";
}

const STARTER_TOPICS = [
  { label: "Study Abroad Options", prompt: "What study abroad options do you offer?", Icon: Plane },
  { label: "Exam Guidance", prompt: "Can you guide me on exams and preparation?", Icon: FileText },
  { label: "Country Information", prompt: "Which countries can I study in with Pathway?", Icon: Globe },
  { label: "Common Questions", prompt: "What services does Pathway Education Consultancy provide?", Icon: HelpCircle },
];

const WHATSAPP_NUMBERS = new Set(["919409161562"]);

const LINK_TOKEN_RE =
  /(https?:\/\/[^\s<>()]+|(?<!\w)wa\.me\/[0-9]+[^\s<>()]*|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|\/#enquiry\b|\+?\d[\d\s()-]{8,16}\d)/gi;

function trimTrailingPunct(raw: string): { core: string; trailing: string } {
  const m = raw.match(/^(.*?)([.,;:!?)\]]*)$/);
  return { core: m?.[1] ?? raw, trailing: m?.[2] ?? "" };
}

function renderMessageWithLinks(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  LINK_TOKEN_RE.lastIndex = 0;

  while ((match = LINK_TOKEN_RE.exec(text)) !== null) {
    const start = match.index;
    const rawMatch = match[0];

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const { core, trailing } = trimTrailingPunct(rawMatch);
    const lower = core.toLowerCase();
    let href: string | null = null;
    let isExternal = false;
    let ariaLabel: string | undefined;

    if (lower.startsWith("http://") || lower.startsWith("https://")) {
      href = core;
      isExternal = true;
    } else if (lower.startsWith("wa.me/")) {
      href = `https://${core}`;
      isExternal = true;
      ariaLabel = "Open WhatsApp chat";
    } else if (lower === "/#enquiry") {
      href = "/#enquiry";
      ariaLabel = "Go to enquiry form";
    } else if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(core)) {
      href = `mailto:${core}`;
      ariaLabel = `Email ${core}`;
    } else {
      const digits = core.replace(/\D/g, "");
      if (digits.length >= 10 && digits.length <= 13) {
        const beforeCtx = text.slice(Math.max(0, start - 24), start);
        const afterCtx = text.slice(
          start + rawMatch.length,
          Math.min(text.length, start + rawMatch.length + 20)
        );
        const isWhatsApp =
          WHATSAPP_NUMBERS.has(digits) ||
          /whatsapp[\s:()\-]*$/i.test(beforeCtx) ||
          /^\s*[),;]?\s*(?:on\s+|via\s+)?whatsapp\b/i.test(afterCtx);

        if (isWhatsApp) {
          const waDigits = digits.length === 10 ? `91${digits}` : digits;
          href = `https://wa.me/${waDigits}`;
          isExternal = true;
          ariaLabel = `Chat on WhatsApp (${core})`;
        } else {
          const telValue = core.trim().startsWith("+")
            ? `+${digits}`
            : digits.length === 10
              ? `+91${digits}`
              : `+${digits}`;
          href = `tel:${telValue}`;
          ariaLabel = `Call ${core}`;
        }
      }
    }

    if (href) {
      nodes.push(
        <a
          key={`${start}-${core}`}
          href={href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          aria-label={ariaLabel}
          className="pw-helper-link"
        >
          {core}
        </a>
      );
      if (trailing) nodes.push(trailing);
    } else {
      nodes.push(rawMatch);
    }

    lastIndex = start + rawMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function StudentHelperWidget() {
  const [open, setOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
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
            "Could not respond right now. Please try again in a moment."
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
      setError("Network issue. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Student Helper"
          className="pw-helper-fab"
        >
          <span className="pw-helper-fab-icon" aria-hidden="true">
            <GraduationCap size={17} strokeWidth={1.85} />
          </span>
          <span className="pw-helper-fab-label">Student Helper</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Student Helper chat"
          className="pw-helper-panel"
        >
          {/* Header */}
          <header className="pw-helper-head">
            <div className="pw-helper-head-left">
              <div className="pw-helper-mark" aria-hidden="true">
                <GraduationCap size={19} strokeWidth={1.8} />
              </div>
              <div className="pw-helper-head-copy">
                <h2 className="pw-helper-title">Student Helper</h2>
                <p className="pw-helper-sub">Pathway Education Consultancy</p>
              </div>
            </div>

            <div className="pw-helper-head-actions">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize Student Helper"
                title="Minimize"
                className="pw-helper-icon-btn"
              >
                <Minus size={16} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Student Helper"
                title="Close"
                className="pw-helper-icon-btn"
              >
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>
          </header>

          {/* Scrollable Conversation Area */}
          <div ref={listRef} className="pw-helper-body">
            {/* Welcome Card with subtle champagne-gold left accent */}
            <div className="pw-helper-welcome">
              <p className="pw-helper-welcome-title">Hello! 👋</p>
              <p className="pw-helper-welcome-text">
                I&apos;m here to help you with courses, study abroad options, and any questions you have.
              </p>
            </div>

            {/* Existing starter prompts styled as subtle dark-glass rows */}
            {messages.length === 0 && !sending && (
              <div className="pw-helper-topics" aria-label="Suggested questions">
                {STARTER_TOPICS.map(({ label, prompt, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="pw-helper-topic-row"
                  >
                    <span className="pw-helper-topic-left">
                      <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <ChevronRight size={16} strokeWidth={1.6} className="pw-helper-topic-arrow" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.role === "user"
                    ? "pw-helper-bubble pw-helper-user"
                    : "pw-helper-bubble pw-helper-bot"
                }
              >
                <p className="pw-helper-text">{renderMessageWithLinks(m.text)}</p>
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

            {error && (
              <p role="alert" className="pw-helper-err">
                {error}
              </p>
            )}
          </div>

          {/* Bottom Input Area */}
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
                aria-label="Ask a question"
                className="pw-helper-input"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length < 2}
                aria-label="Send message"
                className="pw-helper-send"
              >
                <Send size={15} strokeWidth={1.9} />
              </button>
            </form>
          </footer>
        </section>
      )}
    </>
  );
}
