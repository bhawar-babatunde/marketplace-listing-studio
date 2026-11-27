import { test, describe } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { checkSlot1MainImageWithSharp } from "../../server/services/images";

describe("Slot 1 Main Image Pure White Background & 85% Fill Check", () => {
  test("Pure white background image with 85% subject fill should PASS all checks", async () => {
    // 1000x1000 canvas with pure white background (RGB 255, 255, 255)
    // Product in center occupying 850x850 (85% fill)
    const width = 1000;
    const height = 1000;

    const baseImage = sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    });

    // 850px centered dark subject (leaves 75px margin on each side: 75 + 850 + 75 = 1000)
    const productSubject = await sharp({
      create: {
        width: 850,
        height: 850,
        channels: 3,
        background: { r: 50, g: 50, b: 50 },
      },
    })
      .png()
      .toBuffer();

    const imageBuffer = await baseImage
      .composite([{ input: productSubject, top: 75, left: 75 }])
      .png()
      .toBuffer();

    const result = await checkSlot1MainImageWithSharp(imageBuffer);

    assert.equal(result.borderPureWhite, true, "Border must be identified as pure white");
    assert.equal(result.nonWhiteBorderPixels, 0, "No non-white border pixels should be detected");
    assert.ok(result.fillPercentage >= 75 && result.fillPercentage <= 92, `Fill should be ~85%, got ${result.fillPercentage}%`);
    assert.equal(result.fillPassed, true, "Fill passed should be true");
    assert.equal(result.passed, true, "Overall check must pass");
    assert.equal(result.issues.length, 0, "No issues should be logged");
  });

  test("Image with non-white border pixels should FAIL pure white border check", async () => {
    // Canvas with grey border (RGB 240, 240, 240)
    const width = 500;
    const height = 500;

    const greyBorderImage = await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 220, g: 220, b: 220 }, // Non-white background
      },
    })
      .png()
      .toBuffer();

    const result = await checkSlot1MainImageWithSharp(greyBorderImage);

    assert.equal(result.borderPureWhite, false, "Non-white background must fail border check");
    assert.ok(result.nonWhiteBorderPixels > 0, "Non-white border pixels must be greater than 0");
    assert.equal(result.passed, false, "Overall validation must fail");
    assert.ok(
      result.issues.some((i) => i.includes("pure RGB 255,255,255 background")),
      "Must log clear failure issue regarding pure white background"
    );
  });

  test("Image with small product subject (< 75% fill) should FAIL fill check", async () => {
    // 1000x1000 pure white canvas, but product subject is only 400x400 (40% fill)
    const baseImage = sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    });

    const smallSubject = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 3,
        background: { r: 30, g: 30, b: 30 },
      },
    })
      .png()
      .toBuffer();

    const imageBuffer = await baseImage
      .composite([{ input: smallSubject, top: 300, left: 300 }])
      .png()
      .toBuffer();

    const result = await checkSlot1MainImageWithSharp(imageBuffer);

    assert.equal(result.borderPureWhite, true, "Border remains pure white");
    assert.equal(result.fillPassed, false, "Small subject must fail fill check");
    assert.ok(result.fillPercentage < 75, `Expected < 75% fill, got ${result.fillPercentage}%`);
    assert.equal(result.passed, false, "Overall validation must fail");
    assert.ok(
      result.issues.some((i) => i.includes("Product is too small")),
      "Must log issue stating product is too small"
    );
  });

  test("Image with oversized product (> 92% fill) should FAIL edge proximity check", async () => {
    // 1000x1000 canvas, subject is 960x960 (96% fill, almost touching edges)
    const baseImage = sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    });

    const oversizedSubject = await sharp({
      create: {
        width: 960,
        height: 960,
        channels: 3,
        background: { r: 30, g: 30, b: 30 },
      },
    })
      .png()
      .toBuffer();

    const imageBuffer = await baseImage
      .composite([{ input: oversizedSubject, top: 20, left: 20 }])
      .png()
      .toBuffer();

    const result = await checkSlot1MainImageWithSharp(imageBuffer);

    assert.equal(result.fillPassed, false, "Oversized subject must fail fill check");
    assert.ok(result.fillPercentage > 92, `Expected > 92% fill, got ${result.fillPercentage}%`);
    assert.equal(result.passed, false, "Overall validation must fail");
    assert.ok(
      result.issues.some((i) => i.includes("cropped or too close to edges")),
      "Must log issue stating product is too close to edges"
    );
  });
});
