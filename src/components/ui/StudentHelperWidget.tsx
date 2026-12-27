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
  /(https?:\/\/[^\s<>()]+|(?<!\w)wa\.me\/[0-9]+[^\s<>()]*|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|\/(?:#enquiry|study-abroad|why-pathway|updates)\b|\+?\d[\d\s()-]{8,16}\d)/gi;

function trimTrailingPunct(raw: string): { core: string; trailing: string } {
  const m = raw.match(/^(.*?)([.,;:!?)\]]*)$/);
  return { core: m?.[1] ?? raw, trailing: m?.[2] ?? "" };
}

function renderInlineLinksAndBold(
  text: string,
  onNavigateHash?: () => void
): React.ReactNode[] {
  // Split inline **bold** segments safely first
  const boldParts = text.split(/(\*\*[^*]+\*\*)/g);
  const output: React.ReactNode[] = [];

  boldParts.forEach((part, bIdx) => {
    const isBold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
    const rawText = isBold ? part.slice(2, -2) : part;
    // Strip stray single markdown asterisks around words/bullets
    const cleaned = rawText.replace(/\*/g, "");
    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    LINK_TOKEN_RE.lastIndex = 0;

    while ((match = LINK_TOKEN_RE.exec(cleaned)) !== null) {
      const start = match.index;
      const rawMatch = match[0];

      if (start > lastIndex) {
        nodes.push(cleaned.slice(lastIndex, start));
      }

      const { core, trailing } = trimTrailingPunct(rawMatch);
      const lower = core.toLowerCase();
      let href: string | null = null;
      let isExternal = false;
      let isHash = false;
      let ariaLabel: string | undefined;

      let displayLabel = core;
      if (lower.startsWith("http://") || lower.startsWith("https://")) {
        href = core;
        isExternal = true;
        if (lower.includes("instagram.com/pathwayeduconsultancy")) {
          displayLabel = "@pathwayeduconsultancy (Instagram)";
          ariaLabel = "Open Pathway Instagram profile";
        } else if (lower.includes("facebook.com/p/pathway-education-consultancy")) {
          displayLabel = "Pathway on Facebook";
          ariaLabel = "Open Pathway Facebook page";
        } else if (lower.includes("maps.google.com")) {
          displayLabel = "Open on Google Maps";
          ariaLabel = "Open Pathway office on Google Maps";
        }
      } else if (lower.startsWith("wa.me/")) {
        href = `https://${core}`;
        isExternal = true;
        ariaLabel = "Open WhatsApp chat";
      } else if (
        lower === "/#enquiry" ||
        lower === "/study-abroad" ||
        lower === "/why-pathway" ||
        lower === "/updates"
      ) {
        href = core;
        isHash = lower === "/#enquiry";
        ariaLabel = `Go to ${core}`;
      } else if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(core)) {
        href = `mailto:${core}`;
        ariaLabel = `Email ${core}`;
      } else {
        const digits = core.replace(/\D/g, "");
        if (digits.length >= 10 && digits.length <= 13) {
          const beforeCtx = cleaned.slice(Math.max(0, start - 24), start);
          const afterCtx = cleaned.slice(
            start + rawMatch.length,
            Math.min(cleaned.length, start + rawMatch.length + 20)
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
            key={`${bIdx}-${start}-${core}`}
            href={href}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            aria-label={ariaLabel}
            onClick={isHash ? onNavigateHash : undefined}
            className="pw-helper-link"
          >
            {displayLabel}
          </a>
        );
        if (trailing) nodes.push(trailing);
      } else {
        nodes.push(rawMatch);
      }

      lastIndex = start + rawMatch.length;
    }

    if (lastIndex < cleaned.length) {
      nodes.push(cleaned.slice(lastIndex));
    }

    if (isBold) {
      output.push(
        <strong key={`b-${bIdx}`} className="pw-helper-strong">
          {nodes}
        </strong>
      );
    } else {
      output.push(<React.Fragment key={`t-${bIdx}`}>{nodes}</React.Fragment>);
    }
  });

  return output;
}

function renderFormattedMessage(
  text: string,
  onNavigateHash: () => void
): React.ReactNode {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let listType: "ul" | "ol" | null = null;

  const flushList = (keyBase: string) => {
    if (!listItems.length) return;
    if (listType === "ol") {
      blocks.push(
        <ol key={`ol-${keyBase}`} className="pw-helper-list pw-helper-ol">
          {listItems}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyBase}`} className="pw-helper-list pw-helper-ul">
          {listItems}
        </ul>
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(String(idx));
      return;
    }

    const bulletMatch = line.match(/^(?:[*•\-–]+)\s+(.*)$/);
    const numMatch = line.match(/^(\d+)[.)]\s+(.*)$/);

    if (bulletMatch) {
      if (listType !== "ul") flushList(`u-${idx}`);
      listType = "ul";
      listItems.push(
        <li key={`li-${idx}`}>
          {renderInlineLinksAndBold(bulletMatch[1], onNavigateHash)}
        </li>
      );
      return;
    }

    if (numMatch) {
      if (listType !== "ol") flushList(`o-${idx}`);
      listType = "ol";
      listItems.push(
        <li key={`li-${idx}`}>
          {renderInlineLinksAndBold(numMatch[2], onNavigateHash)}
        </li>
      );
      return;
    }

    flushList(String(idx));

    if (/^#{1,4}\s+/.test(line)) {
      const heading = line.replace(/^#{1,4}\s+/, "");
      blocks.push(
        <div key={`h-${idx}`} className="pw-helper-msg-heading">
          {renderInlineLinksAndBold(heading, onNavigateHash)}
        </div>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="pw-helper-text">
        {renderInlineLinksAndBold(line, onNavigateHash)}
      </p>
    );
  });

  flushList("end");
  return <div className="pw-helper-msg-flow">{blocks}</div>;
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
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
          <span className="pw-helper-fab-tooltip" aria-hidden="true">
            Student Helper
          </span>
          <span className="pw-helper-fab-icon" aria-hidden="true">
            <GraduationCap size={21} strokeWidth={1.85} />
          </span>
        </button>
      )}

      {open && (
        <div
          className="pw-helper-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Student Helper chat"
            className="pw-helper-panel"
          >
            {/* Header */}
            <div className="pw-helper-head">
              <div className="pw-helper-head-left">
                <div className="pw-helper-mark" aria-hidden="true">
                  <GraduationCap size={20} strokeWidth={1.8} />
                </div>
                <div className="pw-helper-head-copy">
                  <div className="pw-helper-title">Student Helper</div>
                  <div className="pw-helper-sub">Pathway Education Consultancy</div>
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
                  <Minus size={17} strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Student Helper"
                  title="Close"
                  className="pw-helper-icon-btn"
                >
                  <X size={17} strokeWidth={1.9} />
                </button>
              </div>
            </div>

            {/* Scrollable Conversation Area */}
            <div ref={listRef} className="pw-helper-body">
              <div className="pw-helper-welcome">
                <div className="pw-helper-welcome-title">Hello! 👋</div>
                <div className="pw-helper-welcome-text">
                  I&apos;m here to help you with courses, study abroad options, and any questions you have.
                </div>
              </div>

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
                        <Icon size={17} strokeWidth={1.65} aria-hidden="true" />
                        <span>{label}</span>
                      </span>
                      <ChevronRight size={16} strokeWidth={1.7} className="pw-helper-topic-arrow" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.role === "user"
                      ? "pw-helper-bubble pw-helper-user"
                      : "pw-helper-bubble pw-helper-bot"
                  }
                >
                  {renderFormattedMessage(m.text, () => setOpen(false))}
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
                <div role="alert" className="pw-helper-err">
                  {error}
                </div>
              )}
            </div>

            {/* Bottom Input Area */}
            <div className="pw-helper-foot">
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
            </div>
          </div>
        </div>
      )}
    </>
  );
}
