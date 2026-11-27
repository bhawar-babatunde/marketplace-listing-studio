import { NextResponse } from "next/server";
import { PLAYBOOK_TEMPLATES } from "@/server/services/playbook";

export async function GET() {
  return NextResponse.json({ templates: PLAYBOOK_TEMPLATES });
}
