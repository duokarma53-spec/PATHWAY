import { NextRequest, NextResponse } from "next/server";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { generateAiText } from "@/lib/ai/provider";
import { buildFallbackMessageDraft } from "@/lib/ai/fallbacks";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  let body: {
    studentName?: unknown;
    destination?: unknown;
    course?: unknown;
    intake?: unknown;
    tone?: unknown;
    length?: unknown;
    intent?: unknown;
    customPrompt?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const fullName = String(body.studentName || "").trim();
  const studentFirstName = fullName.split(/\s+/)[0] || "Student";
  const destination = String(body.destination || "").trim().slice(0, 80);
  const course = String(body.course || "").trim().slice(0, 120);
  const intake = String(body.intake || "").trim().slice(0, 60);
  const tone = String(body.tone || "Warm & Professional").trim().slice(0, 40);
  const length = String(body.length || "Short").trim().slice(0, 20);
  const intent = String(body.intent || "Follow-up").trim().slice(0, 60);
  const customPrompt = String(body.customPrompt || "").trim().slice(0, 400);

  const systemPrompt = `You are DuoKarma AI, a concise message-drafting assistant for Pathway Education Consultancy counsellors.
Write ready-to-send WhatsApp or Email messages to prospective students or parents.
Rules:
- Return ONLY the draft message text (no intro, no quotes, no markdown headings).
- Keep it sweet, warm, natural, and crisp (short sentences, easy to read on mobile — no bloated paragraphs).
- Use a ${tone} tone and ${length} length.
- Never invent tuition fees, scholarship amounts, visa guarantees, or deadlines not given.
- Never ask students to send sensitive documents over insecure links or invent fake office policies.`;

  const userPrompt = [
    `Student first name: ${studentFirstName}`,
    destination ? `Destination: ${destination}` : "",
    course ? `Course: ${course}` : "",
    intake ? `Intake: ${intake}` : "",
    `Goal: ${intent}`,
    customPrompt ? `Extra instruction: ${customPrompt}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const aiResult = await generateAiText({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.5,
    maxTokens: 280,
    priority: ["groq", "gemini", "openrouter"],
  });

  if (aiResult) {
    return NextResponse.json({
      draft: aiResult.text,
      mode: "ai",
    });
  }

  return NextResponse.json({
    draft: buildFallbackMessageDraft({
      studentFirstName,
      destination,
      course,
      intake,
      tone,
      intent,
      customPrompt,
    }),
    mode: "instant",
  });
}
