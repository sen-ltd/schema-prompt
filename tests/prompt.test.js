import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { buildPrompt, buildExample } from "../prompt.js";

describe("buildPrompt — simple shapes", () => {
  test("flat object schema lists each field", () => {
    const schema = {
      type: "object",
      properties: {
        name: { type: "string", description: "Full name" },
        age:  { type: "integer", minimum: 0 },
      },
      required: ["name"],
    };
    const out = buildPrompt(schema);
    assert.match(out, /Return a JSON object/);
    assert.match(out, /- name: string \(required\) — Full name/);
    assert.match(out, /- age: integer \[≥ 0\] \(optional\)/);
  });

  test("enum is rendered as 'one of'", () => {
    const schema = {
      type: "object",
      properties: { role: { type: "string", enum: ["admin", "user", "guest"] } },
    };
    const out = buildPrompt(schema);
    assert.match(out, /one of: \["admin","user","guest"\]/);
  });

  test("nested object indents under parent", () => {
    const schema = {
      type: "object",
      properties: {
        user: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string" },
          },
        },
      },
    };
    const out = buildPrompt(schema);
    assert.match(out, /- user: object/);
    assert.match(out, /  - id: integer/);
    assert.match(out, /  - name: string/);
  });

  test("array of objects renders items as nested", () => {
    const schema = {
      type: "object",
      properties: {
        tags: {
          type: "array",
          items: { type: "string", minLength: 1 },
        },
      },
    };
    const out = buildPrompt(schema);
    assert.match(out, /- tags: array/);
    assert.match(out, /  - \(each item\): string \[length ≥ 1\]/);
  });

  test("required field gets (required), others (optional)", () => {
    const schema = {
      type: "object",
      properties: {
        a: { type: "string" },
        b: { type: "string" },
      },
      required: ["a"],
    };
    const out = buildPrompt(schema);
    assert.match(out, /- a: string \(required\)/);
    assert.match(out, /- b: string \(optional\)/);
  });

  test("custom intro / closing", () => {
    const schema = { type: "object", properties: { x: { type: "number" } } };
    const out = buildPrompt(schema, { intro: "CUSTOM INTRO", closing: "CUSTOM CLOSING" });
    assert.match(out, /^CUSTOM INTRO/);
    assert.match(out, /CUSTOM CLOSING$/);
  });
});

describe("buildPrompt — constraint serialisation", () => {
  test("numeric min/max", () => {
    const out = buildPrompt({
      type: "object",
      properties: { confidence: { type: "number", minimum: 0, maximum: 1 } },
    });
    assert.match(out, /\[≥ 0, ≤ 1\]/);
  });

  test("string pattern + format", () => {
    const out = buildPrompt({
      type: "object",
      properties: {
        email: { type: "string", format: "email" },
        code:  { type: "string", pattern: "^[A-Z]{3}\\d+$" },
      },
    });
    assert.match(out, /format: email/);
    assert.match(out, /matches \/\^\[A-Z\]\{3\}/);
  });

  test("array bounds", () => {
    const out = buildPrompt({
      type: "object",
      properties: {
        tags: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 },
      },
    });
    assert.match(out, /min 1 items/);
    assert.match(out, /max 5 items/);
  });
});

describe("buildExample", () => {
  test("synthesizes a shape matching the schema", () => {
    const example = buildExample({
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "integer" },
        active: { type: "boolean" },
      },
    });
    const parsed = JSON.parse(example);
    assert.equal(typeof parsed.name, "string");
    assert.equal(typeof parsed.age, "number");
    assert.equal(typeof parsed.active, "boolean");
  });

  test("synthesizes array of items", () => {
    const example = buildExample({
      type: "object",
      properties: {
        tags: { type: "array", items: { type: "string" } },
      },
    });
    const parsed = JSON.parse(example);
    assert.ok(Array.isArray(parsed.tags));
    assert.equal(parsed.tags.length, 1);
  });

  test("uses const value when given", () => {
    const example = buildExample({
      type: "object",
      properties: { kind: { const: "fixed" } },
    });
    const parsed = JSON.parse(example);
    assert.equal(parsed.kind, "fixed");
  });

  test("uses first enum value", () => {
    const example = buildExample({
      type: "object",
      properties: { role: { enum: ["admin", "user"] } },
    });
    const parsed = JSON.parse(example);
    assert.equal(parsed.role, "admin");
  });

  test("format hint shows up in placeholder", () => {
    const example = buildExample({
      type: "object",
      properties: { email: { type: "string", format: "email" } },
    });
    const parsed = JSON.parse(example);
    assert.equal(parsed.email, "<email>");
  });
});
