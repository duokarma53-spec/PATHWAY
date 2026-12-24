import { NextResponse } from "next/server";
import { createSignedChallenge } from "@/lib/security/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const challenge = createSignedChallenge();
  return NextResponse.json(challenge, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
