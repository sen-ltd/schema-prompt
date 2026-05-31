import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { validate } from "../validate.js";

describe("validate — type checks", () => {
  test("matching primitive types pass", () => {
    assert.deepEqual(validate({ type: "string" }, "hello"), []);
    assert.deepEqual(validate({ type: "number" }, 42), []);
    assert.deepEqual(validate({ type: "boolean" }, true), []);
    assert.deepEqual(validate({ type: "null" }, null), []);
  });

  test("type mismatch yields an error with path", () => {
    const errs = validate({ type: "string" }, 42);
    assert.equal(errs.length, 1);
    assert.match(errs[0].message, /expected string, got number/);
    assert.equal(errs[0].path, "$");
  });

  test("integer rejects non-integer number", () => {
    const errs = validate({ type: "integer" }, 3.14);
    assert.equal(errs.length, 1);
  });

  test("integer accepts whole numbers", () => {
    assert.deepEqual(validate({ type: "integer" }, 3), []);
  });

  test("array union types", () => {
    const schema = { type: ["string", "null"] };
    assert.deepEqual(validate(schema, "x"), []);
    assert.deepEqual(validate(schema, null), []);
    assert.equal(validate(schema, 42).length, 1);
  });
});

describe("validate — enum and const", () => {
  test("enum match passes", () => {
    assert.deepEqual(validate({ enum: ["a", "b", "c"] }, "b"), []);
  });

  test("enum miss fails", () => {
    const errs = validate({ enum: ["a", "b"] }, "c");
    assert.equal(errs.length, 1);
    assert.match(errs[0].message, /must be one of/);
  });

  test("const exact match passes", () => {
    assert.deepEqual(validate({ const: 42 }, 42), []);
  });

  test("const mismatch fails", () => {
    const errs = validate({ const: 42 }, 41);
    assert.match(errs[0].message, /must equal 42/);
  });
});

describe("validate — numeric constraints", () => {
  test("minimum / maximum", () => {
    const schema = { type: "number", minimum: 0, maximum: 1 };
    assert.deepEqual(validate(schema, 0.5), []);
    assert.deepEqual(validate(schema, 0), []);
    assert.deepEqual(validate(schema, 1), []);
    assert.equal(validate(schema, -0.1).length, 1);
    assert.equal(validate(schema, 1.1).length, 1);
  });
});

describe("validate — string constraints", () => {
  test("minLength / maxLength", () => {
    const schema = { type: "string", minLength: 2, maxLength: 5 };
    assert.deepEqual(validate(schema, "abc"), []);
    assert.equal(validate(schema, "a").length, 1);
    assert.equal(validate(schema, "abcdef").length, 1);
  });

  test("pattern", () => {
    const schema = { type: "string", pattern: "^[A-Z]{3}$" };
    assert.deepEqual(validate(schema, "ABC"), []);
    assert.equal(validate(schema, "abc").length, 1);
    assert.equal(validate(schema, "ABCD").length, 1);
  });
});

describe("validate — object / required", () => {
  test("required missing reports per-field error", () => {
    const schema = {
      type: "object",
      properties: { a: { type: "string" }, b: { type: "number" } },
      required: ["a", "b"],
    };
    const errs = validate(schema, { a: "x" });
    assert.equal(errs.length, 1);
    assert.match(errs[0].path, /b$/);
    assert.match(errs[0].message, /required property missing/);
  });

  test("nested property error includes full path", () => {
    const schema = {
      type: "object",
      properties: {
        user: {
          type: "object",
          properties: { age: { type: "integer", minimum: 0 } },
        },
      },
    };
    const errs = validate(schema, { user: { age: -5 } });
    assert.equal(errs.length, 1);
    assert.equal(errs[0].path, "$.user.age");
  });

  test("extra properties don't fail (no additionalProperties enforcement)", () => {
    const schema = {
      type: "object",
      properties: { a: { type: "string" } },
    };
    assert.deepEqual(validate(schema, { a: "x", b: 1 }), []);
  });
});

describe("validate — array / items", () => {
  test("array bounds", () => {
    const schema = {
      type: "array", items: { type: "string" }, minItems: 1, maxItems: 3,
    };
    assert.deepEqual(validate(schema, ["a"]), []);
    assert.deepEqual(validate(schema, ["a", "b", "c"]), []);
    assert.equal(validate(schema, []).length, 1);
    assert.equal(validate(schema, ["a", "b", "c", "d"]).length, 1);
  });

  test("each item validates and reports index in path", () => {
    const schema = { type: "array", items: { type: "integer" } };
    const errs = validate(schema, [1, "two", 3]);
    assert.equal(errs.length, 1);
    assert.equal(errs[0].path, "$[1]");
  });
});

describe("validate — realistic LLM output", () => {
  test("good response passes", () => {
    const schema = {
      type: "object",
      properties: {
        sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
        confidence: { type: "number", minimum: 0, maximum: 1 },
        keywords: { type: "array", items: { type: "string" }, maxItems: 5 },
      },
      required: ["sentiment", "confidence"],
    };
    const good = { sentiment: "positive", confidence: 0.87, keywords: ["fast", "easy"] };
    assert.deepEqual(validate(schema, good), []);
  });

  test("bad response collects multiple errors", () => {
    const schema = {
      type: "object",
      properties: {
        sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
        confidence: { type: "number", minimum: 0, maximum: 1 },
      },
      required: ["sentiment", "confidence"],
    };
    const bad = { sentiment: "happy", confidence: 1.5 };
    const errs = validate(schema, bad);
    assert.equal(errs.length, 2);
  });
});
