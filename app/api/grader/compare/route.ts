import { NextRequest, NextResponse } from "next/server";
import { gradeListing, buildCompareAnalysis } from "@/server/services/grader";
import { getBrands, createGrade } from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mine, competitors = [], brandId } = body;

    if (!mine || !mine.title) {
      return NextResponse.json(
        { error: "My listing data with a title is required for grading." },
        { status: 400 }
      );
    }

    // 1. Resolve brand allowed claims
    let allowedClaims: string[] = [];
    try {
      let targetBrandId = brandId;
      if (!targetBrandId) {
        const brands = await getBrands();
        if (brands.length > 0) targetBrandId = brands[0].id;
      }
      if (targetBrandId) {
        const profile = await getBrandProfile(targetBrandId);
        if (profile && Array.isArray(profile.allowed_claims)) {
          allowedClaims = profile.allowed_claims;
        }
      }
    } catch (e) {
      console.warn("Could not load brand allowed claims:", e);
    }

    // 2. Grade "Mine" listing using prompt 6.9
    const gradedMine = await gradeListing({
      ...mine,
      role: "mine",
    });

    // 3. Grade each Competitor listing using prompt 6.9
    const gradedCompetitors = await Promise.all(
      competitors.map(async (comp: any) => {
        return await gradeListing({
          ...comp,
          role: "competitor",
        });
      })
    );

    // 4. Build compare analysis ("Where you lose" + "Claims you don't make")
    const compareResult = buildCompareAnalysis(gradedMine, gradedCompetitors, allowedClaims);

    // 5. Save audit to grades table for persistence
    try {
      await createGrade({
        inputJson: JSON.stringify({
          mine: { title: mine.title, asin: mine.asin, marketplace: mine.marketplace },
          competitors: competitors.map((c: any) => ({ title: c.title, asin: c.asin })),
        }),
        scoresJson: JSON.stringify({
          myTotal: gradedMine.total,
          breakdown: gradedMine.breakdown,
          competitors: gradedCompetitors.map((c) => ({
            asin: c.asin,
            title: c.title,
            total: c.total,
            breakdown: c.breakdown,
          })),
        }),
        findingsJson: JSON.stringify({
          bottleneck: gradedMine.bottleneck,
          top_3_fixes: gradedMine.top_3_fixes,
          whereYouLose: compareResult.whereYouLose,
          claimsYouDontMake: compareResult.claimsYouDontMake,
          summary: compareResult.summary,
        }),
      });
    } catch (saveErr) {
      console.warn("Failed to persist grade to database:", saveErr);
    }

    return NextResponse.json({
      success: true,
      result: compareResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to complete compare grading" },
      { status: 500 }
    );
  }
}
