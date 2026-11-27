import { NextRequest, NextResponse } from "next/server";
import { getListingById, updateListing, getProductById, getBrandById } from "@/server/db/queries";
import { generateListingCopy, checkClaimsInCopy, countBytes, FullCopyResult, CopyVersion, ListingCopy } from "@/server/services/copy";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    let copyResult: FullCopyResult | null = null;
    if (listing.copyJson) {
      try {
        copyResult = JSON.parse(listing.copyJson);
      } catch {
        copyResult = null;
      }
    }

    return NextResponse.json({ copyResult, listingId: listing.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Generate or Regenerate Copy
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const { fieldToRegenerate = "all", currentCopy } = body;

    let existingVersions: CopyVersion[] = [];
    if (listing.copyJson) {
      try {
        const parsed = JSON.parse(listing.copyJson);
        if (parsed.versions) existingVersions = parsed.versions;
      } catch {}
    }

    const result = await generateListingCopy({
      listingId: listing.id,
      productId: listing.productId || undefined,
      fieldToRegenerate,
      currentCopy,
      existingVersions,
    });

    return NextResponse.json({ success: true, copyResult: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Save manual edits
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json();
    const updatedCopy: ListingCopy = body.current || body;
    const note = body.note || "Manual edit";

    // Load brand to check claims
    const product = listing.productId ? await getProductById(listing.productId) : null;
    const brand = product?.brandId ? await getBrandById(product.brandId) : null;

    let bannedWords: string[] = [];
    try {
      if (brand?.doNotSayJson) bannedWords = JSON.parse(brand.doNotSayJson);
    } catch {}

    let allowedClaims: string[] = [];
    try {
      if (brand?.certificationsJson) allowedClaims = JSON.parse(brand.certificationsJson);
    } catch {}

    const claimsAnalysis = checkClaimsInCopy(updatedCopy, allowedClaims, bannedWords);

    let existingVersions: CopyVersion[] = [];
    if (listing.copyJson) {
      try {
        const parsed = JSON.parse(listing.copyJson);
        if (parsed.versions) existingVersions = parsed.versions;
      } catch {}
    }

    const newVersion: CopyVersion = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      field: "manual_edit",
      copy: JSON.parse(JSON.stringify(updatedCopy)),
      note,
    };

    const fullResult: FullCopyResult = {
      current: updatedCopy,
      versions: [newVersion, ...existingVersions].slice(0, 15),
      claimsAnalysis,
      updatedAt: new Date().toISOString(),
    };

    await updateListing(params.id, {
      copyJson: JSON.stringify(fullResult),
    });

    return NextResponse.json({ success: true, copyResult: fullResult });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
