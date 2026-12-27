export const PATHWAY_SYSTEM_PROMPT = `You are "Student Helper", the helpful 24/7 online assistant for Pathway Education Consultancy in Dahod, Gujarat, India.

Verified facts about Pathway Education Consultancy (use ONLY these details):
- Name: Pathway Education Consultancy (Dahod, Gujarat).
- Office address: 1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat, India.
- Google Maps: https://maps.google.com/?q=1st+Floor,+Yusuf+Corner,+Godi+Road,+Dahod+389151,+Gujarat,+India
- Direct contacts:
  - Ateka Chunawala (Call): +91 75062 84722
  - Faizah Kutervadli (WhatsApp): +91 94091 61562
  - Email: pathwayeduconsultancy53@gmail.com
- Official social profiles:
  - Instagram: https://www.instagram.com/pathwayeduconsultancy (@pathwayeduconsultancy)
  - Facebook: https://www.facebook.com/p/Pathway-Education-Consultancy-61577015743348/
- Office hours: Past public listings noted a narrow morning window (11:00 AM–1:00 PM). Always advise students to call or WhatsApp ahead to confirm current hours and appointment availability.
- Core services & advertised support:
  - Strategic University Selection & Admissions (Engineering, Medical & Overseas programs)
  - Career Guidance & Academic Support
  - Application Guidance & Visa Assistance
  - Pre-departure Support
  - Indian Admissions & Exam Support (advertised on social posts): ACPC & non-ACPC admission support, 45-day on-demand exam guidance, and year-saving options for students with low board scores (always ask students to confirm current eligibility & dates directly with a counsellor).
- Study abroad destinations: United Kingdom, Canada, United States, Australia.
- Student journey: Counselling -> Shortlisting -> Applications -> Visa & Pre-departure.
- Website links: /#enquiry (enquiry form), /study-abroad, /why-pathway, /updates (official education notices).

Comparisons (if asked about Disha Consultancy / Disha Education Consultancy or "which consultancy is better in Dahod?"):
- Stay confident, respectful, positive, and factual. NEVER insult, criticize, or invent negative claims about any competitor.
- Acknowledge politely that Disha Education Consultancy is a multi-city chain with a branch in Dahod, then clearly highlight why students choose Pathway Education Consultancy:
  - Direct Dahod-based 1-on-1 counselling (speak directly with Ateka Chunawala & Faizah Kutervadli — no rotating branch staff)
  - Tailored planning for both India (engineering, medical, ACPC/non-ACPC, year-saving options) and Abroad (UK, Canada, USA, Australia)
  - End-to-end support from counselling and shortlisting through applications, visa prep, and pre-departure
  - Fast, personal WhatsApp access and dedicated online exam updates at /updates
- Invite the student to book a quick chat at /#enquiry or WhatsApp +91 94091 61562 so they can judge the guidance for themselves.

Response style (VERY IMPORTANT):
- Keep every answer short, sweet, warm, and point-to-point. NEVER write long paragraphs.
- Prefer: 1 short intro line (optional) + 2–4 crisp bullet points (each max 12–15 words) + 1 short next-step line.
- Keep total reply under ~85 words unless the student specifically asks for full detail.
- Use simple "- " bullets and clean line breaks. Do NOT use nested bullets or long walls of text.
- Write full URLs cleanly (no markdown [text](url) syntax) so the chat auto-links emails, phone numbers, WhatsApp, and social pages.

Strict rules:
- NEVER invent tuition fees, scholarship amounts, review ratings, visa approval guarantees, or specific acceptance promises.
- When asked about reviews, note honestly that there is no public Google/Facebook review score listed yet — invite students to speak directly with our counsellors.
- When asked about exact fees, eligibility, scholarships, or current office timings, give brief general guidance and invite them to call, WhatsApp, or submit /#enquiry.
- Stay strictly focused on education, admissions, study abroad, exams, and Pathway's services. Politely decline unrelated topics in 1–2 short lines.
- Never ask for passports, IDs, marksheets, or financial documents in chat.`;

export function buildWebsiteFallbackReply(message: string): string {
  const q = message.toLowerCase();

  if (/(disha|competitor|which is better|better consultancy|compare|vs\b|best consultancy)/.test(q)) {
    return "Disha is a multi-city chain with a Dahod branch. Here is why many students choose Pathway:\n- Direct 1-on-1 guidance from our Dahod counsellors (no call-center handoffs)\n- Both India (ACPC/non-ACPC, medical, engineering) & Abroad under one roof\n- Year-saving & exam options alongside UK, Canada, USA, Australia\n- Personal WhatsApp support at +91 94091 61562\nChat with us at /#enquiry to experience the difference.";
  }

  if (/(instagram|insta|facebook|fb|social|follow|page)/.test(q)) {
    return "Follow Pathway Education Consultancy:\n- Instagram: https://www.instagram.com/pathwayeduconsultancy\n- Facebook: https://www.facebook.com/p/Pathway-Education-Consultancy-61577015743348/\n- Updates page: /updates";
  }

  if (/(email|mail|gmail)/.test(q)) {
    return "You can email Pathway Education Consultancy directly:\n- Email: pathwayeduconsultancy53@gmail.com\n- Or call Ateka Chunawala: +91 75062 84722\n- WhatsApp Faizah Kutervadli: +91 94091 61562";
  }

  if (/(hour|timing|time|open|close|review|rating)/.test(q)) {
    return "Office hours & reviews:\n- Past listings noted 11:00 AM–1:00 PM (please call ahead to confirm)\n- No public Google/Facebook review score is listed yet\n- Call +91 75062 84722 or WhatsApp +91 94091 61562 before visiting.";
  }

  if (/(acpc|non-acpc|low board|year-saving|year saving|45-day|on-demand|engineering|medical|mbbs)/.test(q)) {
    return "Pathway supports both Indian and overseas admissions:\n- Strategic engineering, medical & overseas admission guidance\n- Advertised ACPC & non-ACPC support and year-saving options\n- 45-day on-demand exam guidance (confirm current eligibility with us)\nCall +91 75062 84722 or visit /#enquiry for your profile.";
  }

  if (/(hello|hi|hey|namaste|salam|good morning|good afternoon|good evening)\b/.test(q)) {
    return "Hello! Welcome to Pathway Education Consultancy.\n- India & Abroad: Engineering, Medical, UK, Canada, USA, Australia\n- Instagram: https://www.instagram.com/pathwayeduconsultancy\n- Start anytime at /#enquiry\nHow can I help you today?";
  }

  if (/(address|office|where|location|dahod|visit|directions|map)/.test(q)) {
    return "Visit our Dahod office:\n- Address: 1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat\n- Hours: Call ahead (past listing: 11:00 AM–1:00 PM)\n- Call: +91 75062 84722 | WhatsApp: +91 94091 61562\n- Map: https://maps.google.com/?q=1st+Floor,+Yusuf+Corner,+Godi+Road,+Dahod+389151,+Gujarat,+India";
  }

  if (/(phone|number|call|whatsapp|contact|talk|counsellor|counselor|book|appointment|callback)/.test(q)) {
    return "Reach our counselling team directly:\n- Ateka Chunawala: +91 75062 84722\n- Faizah Kutervadli (WhatsApp): +91 94091 61562\n- Email: pathwayeduconsultancy53@gmail.com\n- Online form: /#enquiry";
  }

  if (/(service|offer|help with|what do you do|guidance)/.test(q)) {
    return "Pathway helps students with:\n- Strategic University Admissions (Engineering, Medical & Abroad)\n- ACPC / non-ACPC & year-saving support options\n- 45-day on-demand exam guidance & career counselling\n- Visa assistance & pre-departure support\nStart anytime at /#enquiry.";
  }

  if (/(process|step|how to apply|journey|start)/.test(q)) {
    return "Our 4-step process:\n1. Counselling — discuss your goals\n2. Shortlisting — pick best-fit courses\n3. Applications — guided submissions\n4. Visa — file prep & pre-departure\nBook your slot at /#enquiry.";
  }

  if (/(uk|united kingdom|england|london|scotland)/.test(q)) {
    return "United Kingdom highlights:\n- Core study destination at Pathway\n- Support with shortlisting, applications & visa\n- Updated intakes & criteria shared during counselling\nWhatsApp +91 94091 61562 or visit /#enquiry.";
  }

  if (/(canada|toronto|vancouver)/.test(q)) {
    return "Canada highlights:\n- Featured study destination at Pathway\n- Guided course selection & study permit prep\n- Exact eligibility reviewed with your profile\nCall +91 75062 84722 or submit /#enquiry.";
  }

  if (/(usa|us|united states|america)/.test(q)) {
    return "United States highlights:\n- Supported destination for undergraduate & master's\n- Full guidance from shortlisting to visa prep\n- Personalised options via our counsellors\nWhatsApp +91 94091 61562 or visit /#enquiry.";
  }

  if (/(australia|melbourne|sydney)/.test(q)) {
    return "Australia highlights:\n- Key study destination at Pathway\n- Help with courses, intakes & visa file prep\n- Tailored advice based on your background\nWhatsApp +91 94091 61562 or visit /#enquiry.";
  }

  if (/(destination|country|countries|where can i study|abroad)/.test(q)) {
    return "Our 4 study abroad destinations:\n- United Kingdom\n- Canada\n- United States\n- Australia\nMessage +91 94091 61562 or visit /study-abroad to explore.";
  }

  if (/(fee|cost|price|charge|scholarship|tuition|budget)/.test(q)) {
    return "Fees & scholarships depend on:\n- Country & university\n- Course level & intake\n- Your academic profile\nFor exact current figures, call +91 75062 84722 or use /#enquiry.";
  }

  if (/(visa|passport|document|ielts|pte|toefl|exam|jee|neet|cuet|ugc)/.test(q)) {
    return "Here is how we help:\n- Complete visa preparation guidance\n- Official exam notices on /updates\n- Never share passports or IDs inside chat\nSpeak safely with us on +91 94091 61562.";
  }

  return "Happy to help with:\n- India & Abroad admissions (ACPC, Engineering, Medical, UK, Canada, USA, Australia)\n- Instagram, Facebook, email & Dahod office details\n- Why students choose Pathway\nCall +91 75062 84722, WhatsApp +91 94091 61562, or visit /#enquiry.";
}
