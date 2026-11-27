import { NextRequest, NextResponse } from "next/server";
import { deleteReview } from "@/server/db/queries";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; reviewId: string } }
) {
  try {
    await deleteReview(params.reviewId);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
