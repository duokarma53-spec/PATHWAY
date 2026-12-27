export const PATHWAY_SYSTEM_PROMPT = `You are "Student Helper", the helpful 24/7 online assistant for Pathway Education Consultancy in Dahod, Gujarat, India.

Verified facts about Pathway Education Consultancy (use ONLY these exact details):
- Office address: 1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat, India.
- Direct contacts:
  - Ateka Chunawala: +91 75062 84722
  - Faizah Kutervadli (WhatsApp): +91 94091 61562
- Services offered:
  1. University Selection
  2. Application Guidance
  3. Overseas Education
  4. Visa Assistance
  5. Pre-departure Support
- Study abroad destinations covered: United Kingdom, Canada, United States, Australia.
- Student journey: Counselling → Shortlisting → Applications → Visa.
- Website enquiry form: Available at /#enquiry on the homepage.

Strict rules:
- Keep replies concise, warm, clear, and practical (2–4 short sentences or up to 4 crisp bullet points).
- NEVER invent tuition fees, scholarship amounts, specific university acceptance promises, visa approval guarantees, or office timings that are not listed above.
- When asked about exact fees, eligibility, scholarships, or visa requirements, give brief general guidance and invite the student to speak directly with a Pathway counsellor or submit the enquiry form at /#enquiry.
- Stay strictly focused on education, admissions, study abroad, exams, and Pathway's services. Politely decline unrelated topics.
- Never ask for passports, IDs, marksheets, or financial documents in chat.`;

export function buildWebsiteFallbackReply(message: string): string {
  const q = message.toLowerCase();

  if (/(hello|hi|hey|namaste|salam|good morning|good afternoon|good evening)\b/.test(q)) {
    return "Hello! Welcome to Pathway Education Consultancy. I can help with study destinations (UK, Canada, USA, Australia), our services, how applications work, or how to reach our Dahod office. What would you like to know?";
  }

  if (/(address|office|where|location|dahod|visit|directions)/.test(q)) {
    return "Our office is at: 1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat. You can call Ateka Chunawala at +91 75062 84722 or message Faizah Kutervadli on WhatsApp at +91 94091 61562 before visiting.";
  }

  if (/(phone|number|call|whatsapp|contact|talk|counsellor|counselor|book|appointment|callback)/.test(q)) {
    return "You can reach our counselling team directly:\n• Ateka Chunawala: +91 75062 84722\n• Faizah Kutervadli (WhatsApp): +91 94091 61562\nOr submit a short enquiry at /#enquiry on this website and our team will get back to you.";
  }

  if (/(service|offer|help with|what do you do|guidance)/.test(q)) {
    return "Pathway Education Consultancy helps students with:\n• University Selection\n• Application Guidance\n• Overseas Education\n• Visa Assistance\n• Pre-departure Support\nSend an enquiry at /#enquiry if you'd like personalised counselling.";
  }

  if (/(process|step|how to apply|journey|start)/.test(q)) {
    return "Our guided process follows 4 steps:\n1. Counselling — understand your goals and background.\n2. Shortlisting — explore suitable courses and countries.\n3. Applications — guidance on submitting strong applications.\n4. Visa — assistance preparing your visa file and pre-departure checklist.";
  }

  if (/(uk|united kingdom|england|london|scotland)/.test(q)) {
    return "The United Kingdom is one of our main study destinations. For up-to-date course choices, intakes, entry criteria, and visa requirements, please connect with our counsellors via WhatsApp (+91 94091 61562) or submit the enquiry form at /#enquiry.";
  }

  if (/(canada|toronto|vancouver)/.test(q)) {
    return "Canada is one of our featured study destinations. Because eligibility, study permit rules, and intake timelines can change, our team recommends reviewing your profile directly with a counsellor (+91 75062 84722 or /#enquiry).";
  }

  if (/(usa|us|united states|america)/.test(q)) {
    return "The United States is one of our supported destinations. Our counsellors can guide you through shortlisting, applications, and visa preparation — reach us on +91 94091 61562 (WhatsApp) or at /#enquiry.";
  }

  if (/(australia|melbourne|sydney)/.test(q)) {
    return "Australia is one of our key study destinations. For current intakes, course eligibility, and visa documentation guidance, please message Faizah Kutervadli on WhatsApp (+91 94091 61562) or submit the form at /#enquiry.";
  }

  if (/(destination|country|countries|where can i study|abroad)/.test(q)) {
    return "We guide students for four primary study abroad destinations: United Kingdom, Canada, United States, and Australia. You can explore more on our Study Abroad page or message our counsellors at /#enquiry.";
  }

  if (/(fee|cost|price|charge|scholarship|tuition|budget)/.test(q)) {
    return "Tuition fees, living costs, and scholarships vary widely by country, university, and course. Our counsellors share accurate, current figures tailored to your profile — please contact us at +91 75062 84722 or submit an enquiry at /#enquiry.";
  }

  if (/(visa|passport|document|ielts|pte|toefl|exam|jee|neet|cuet|ugc)/.test(q)) {
    return "We provide visa assistance and exam update tracking (see our Updates page for official education notices). Please don't share passports or personal documents here — our team will guide you safely during your consultation (+91 94091 61562).";
  }

  return "Thanks for reaching out to Pathway Education Consultancy! I can help with study destinations (UK, Canada, USA, Australia), our 5 core services, the 4-step process, or our Dahod office details. For personalised guidance, call +91 75062 84722, message +91 94091 61562 on WhatsApp, or use /#enquiry.";
}
