import { NextRequest, NextResponse } from "next/server";
import { getPlaybookById, updatePlaybook, deletePlaybook } from "@/server/db/queries";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const playbook = await getPlaybookById(params.id);
    if (!playbook) {
      return NextResponse.json({ error: "Playbook not found" }, { status: 404 });
    }
    return NextResponse.json({ playbook });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch playbook" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { title, status, notes, hypothesis, variantAAsset, variantBAsset } = body;

    const updated = await updatePlaybook(params.id, {
      ...(title !== undefined ? { title } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(hypothesis !== undefined
        ? { hypothesis: typeof hypothesis === "object" ? JSON.stringify(hypothesis) : hypothesis }
        : {}),
      ...(variantAAsset !== undefined ? { variantAAsset } : {}),
      ...(variantBAsset !== undefined ? { variantBAsset } : {}),
    });

    return NextResponse.json({ playbook: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update playbook" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await deletePlaybook(params.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete playbook" }, { status: 500 });
  }
}
