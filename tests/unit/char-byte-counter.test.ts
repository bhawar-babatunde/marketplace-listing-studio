import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { countBytes } from "../../server/services/copy-types";

describe("UTF-8 Byte and Character Counter Tests", () => {
  test("ASCII characters should measure exactly 1 byte per character", () => {
    const text = "Example Product Name";
    assert.equal(text.length, 25);
    assert.equal(countBytes(text), 25);
  });

  test("Empty string should be 0 bytes and 0 characters", () => {
    assert.equal(countBytes(""), 0);
    assert.equal("".length, 0);
  });

  test("Latin accented characters (2-byte UTF-8) should count as 2 bytes each", () => {
    // "café" -> 'c', 'a', 'f' are 1 byte each, 'é' is 2 bytes -> total 5 bytes, 4 chars
    const text = "café";
    assert.equal(text.length, 4);
    assert.equal(countBytes(text), 5);

    // "español" -> 'ñ' is 2 bytes -> 7 chars, 8 bytes
    const text2 = "español";
    assert.equal(text2.length, 7);
    assert.equal(countBytes(text2), 8);
  });

  test("Multi-byte CJK / Devanagari characters (3-byte UTF-8) should count correctly", () => {
    // "美容液" (serum) -> 3 chars, 9 bytes
    const japanese = "美容液";
    assert.equal(japanese.length, 3);
    assert.equal(countBytes(japanese), 9);

    // "नमस्ते" -> Devanagari multi-byte sequence
    const hindi = "नमस्ते";
    assert.ok(countBytes(hindi) > hindi.length);
  });

  test("Emoji characters (4-byte UTF-8) should measure 4 bytes per emoji", () => {
    // "🌿" -> 2 UTF-16 code units (surrogate pair, length 2), but 4 UTF-8 bytes
    const emoji = "🌿";
    assert.equal(emoji.length, 2);
    assert.equal(countBytes(emoji), 4);

    const mixed = "Serum 🌿✨";
    // "Serum " (6 bytes) + "🌿" (4 bytes) + "✨" (3 bytes) = 13 bytes
    assert.equal(countBytes(mixed), 13);
  });

  test("Amazon backend search terms <= 249 bytes strict limit boundary testing", () => {
    // Create an exact 249-byte string of ASCII words
    // 24 repeats of "hydrating " (10 bytes each = 240) + "skincares" (9 bytes) = 249 bytes
    const exact249 = "hydrating ".repeat(24) + "skincares";
    assert.equal(countBytes(exact249), 249);
    assert.ok(countBytes(exact249) <= 249, "Exact 249 bytes must pass Amazon limit");

    // Exceed by 1 byte -> 250 bytes
    const overLimit = exact249 + "x";
    assert.equal(countBytes(overLimit), 250);
    assert.ok(countBytes(overLimit) > 249, "250 bytes must fail Amazon limit");

    // 248 bytes -> passes comfortably
    const underLimit = exact249.slice(0, -1);
    assert.equal(countBytes(underLimit), 248);
    assert.ok(countBytes(underLimit) <= 249, "248 bytes must pass");
  });

  test("Amazon title character limit boundary (<= 200 characters)", () => {
    const classicTitleLimit = 200;
    const testTitle = "A".repeat(200);
    assert.equal(testTitle.length, 200);
    assert.ok(testTitle.length <= classicTitleLimit);

    const overTitle = "A".repeat(201);
    assert.ok(overTitle.length > classicTitleLimit);
  });

  test("Bullet points character limit boundary (<= 250 characters each)", () => {
    const bulletLimit = 250;
    const testBullet = "Clinically formulated with pure multi-weight hyaluronic acid to penetrate deeply into epidermal layers for 24-hour hydration lock without pilling under sunscreen or makeup. Dermatologist tested and fragrance free for ultra-sensitive skin types.";
    assert.ok(testBullet.length <= bulletLimit);
  });
});
