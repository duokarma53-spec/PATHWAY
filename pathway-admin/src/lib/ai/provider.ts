export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type AiProviderName = "groq" | "gemini" | "openrouter" | "fallback";

export interface AiCompletionResult {
  text: string;
  provider: AiProviderName;
}

export interface GenerateAiOptions {
  messages: AiChatMessage[];
  temperature?: number;
  maxTokens?: number;
  priority?: ("groq" | "gemini" | "openrouter")[];
}

const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";
const DEFAULT_OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";

async function callGroq(
  messages: AiChatMessage[],
  temperature: number,
  maxTokens: number
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(9000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEFAULT_GROQ_MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  return text || null;
}

async function callGemini(
  messages: AiChatMessage[],
  temperature: number,
  maxTokens: number
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
    },
  };
  if (systemParts) {
    body.systemInstruction = { parts: [{ text: systemParts }] };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      DEFAULT_GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) return null;
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();
  return text || null;
}

async function callOpenRouter(
  messages: AiChatMessage[],
  temperature: number,
  maxTokens: number
): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  // Enforce free-tier model suffix so accidental billing never happens
  const model = DEFAULT_OPENROUTER_MODEL.endsWith(":free")
    ? DEFAULT_OPENROUTER_MODEL
    : "meta-llama/llama-3.3-70b-instruct:free";

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(11000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "DuoKarma AI — Pathway CRM",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  return text || null;
}

export async function generateAiText(
  options: GenerateAiOptions
): Promise<AiCompletionResult | null> {
  const order = options.priority || ["groq", "gemini", "openrouter"];
  const temperature = options.temperature ?? 0.4;
  const maxTokens = options.maxTokens ?? 550;

  for (const provider of order) {
    try {
      let text: string | null = null;
      if (provider === "groq") {
        text = await callGroq(options.messages, temperature, maxTokens);
      } else if (provider === "gemini") {
        text = await callGemini(options.messages, temperature, maxTokens);
      } else if (provider === "openrouter") {
        text = await callOpenRouter(options.messages, temperature, maxTokens);
      }
      if (text) {
        return { text, provider };
      }
    } catch {
      // Continue silently to next free provider or built-in JS fallback
    }
  }

  return null;
}
