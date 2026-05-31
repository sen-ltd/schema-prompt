// JSON Schema → LLM-ready prompt fragment.
//
// The goal is the natural-language portion an LLM consumes when you ask for
// structured output. Libraries like Instructor / Pydantic AI / Outlines
// generate something similar internally; we make it visible so users can
// paste it into raw response_format=json_object API calls (Anthropic,
// OpenAI) without those libraries.
//
// Pure module. No DOM. Tests pass synthetic schemas.

// Render a single property description recursively.
function describeProp(propName, schema, indent = 0) {
  const pad = "  ".repeat(indent);
  const type = jsonType(schema);
  const required = schema._required === true;
  const tag = required ? " (required)" : " (optional)";
  const desc = schema.description ? ` — ${schema.description}` : "";

  if (type === "object" && schema.properties) {
    const inner = describeObject(schema, indent + 1);
    return `${pad}- ${propName}: object${tag}${desc}\n${inner}`;
  }
  if (type === "array" && schema.items) {
    const arrayConstraint = formatConstraints(schema);
    const itemDesc = describeProp("(each item)", schema.items, indent + 1);
    return `${pad}- ${propName}: array${arrayConstraint}${tag}${desc}\n${itemDesc}`;
  }
  const constraint = formatConstraints(schema);
  return `${pad}- ${propName}: ${type}${constraint}${tag}${desc}`;
}

// Describe an object schema's properties block.
function describeObject(schema, indent) {
  const props = schema.properties || {};
  const required = new Set(schema.required || []);
  const lines = [];
  for (const [name, sub] of Object.entries(props)) {
    sub._required = required.has(name);
    lines.push(describeProp(name, sub, indent));
  }
  return lines.join("\n");
}

function jsonType(schema) {
  if (Array.isArray(schema.type)) return schema.type.join(" | ");
  if (schema.type) return schema.type;
  if (schema.enum) return "enum";
  if (schema.const !== undefined) return "constant";
  if (schema.properties) return "object";
  if (schema.items) return "array";
  return "any";
}

function formatConstraints(schema) {
  const parts = [];
  if (schema.enum) parts.push(`one of: ${JSON.stringify(schema.enum)}`);
  if (schema.const !== undefined) parts.push(`= ${JSON.stringify(schema.const)}`);
  if (schema.minimum !== undefined) parts.push(`≥ ${schema.minimum}`);
  if (schema.maximum !== undefined) parts.push(`≤ ${schema.maximum}`);
  if (schema.minLength !== undefined) parts.push(`length ≥ ${schema.minLength}`);
  if (schema.maxLength !== undefined) parts.push(`length ≤ ${schema.maxLength}`);
  if (schema.pattern) parts.push(`matches /${schema.pattern}/`);
  if (schema.format) parts.push(`format: ${schema.format}`);
  if (schema.minItems !== undefined) parts.push(`min ${schema.minItems} items`);
  if (schema.maxItems !== undefined) parts.push(`max ${schema.maxItems} items`);
  return parts.length ? ` [${parts.join(", ")}]` : "";
}

// Top-level: produce the full prompt fragment (intro line + property bullets).
export function buildPrompt(schema, opts = {}) {
  const intro = opts.intro ||
    "Return a JSON object that conforms to the following structure. Output JSON only — no prose, no code fences.";
  const fields = schema.properties ? describeObject(schema, 0) : describeProp("(value)", schema, 0);
  const closing = opts.closing || "Use null for fields you cannot determine. Do not invent data.";
  return `${intro}\n\nFields:\n${fields}\n\n${closing}`;
}

// Also produce an example JSON shape with placeholder values matching the schema.
export function buildExample(schema) {
  return JSON.stringify(synthesize(schema), null, 2);
}

function synthesize(schema) {
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  const type = jsonType(schema);
  if (type === "object" && schema.properties) {
    const out = {};
    for (const [name, sub] of Object.entries(schema.properties)) {
      out[name] = synthesize(sub);
    }
    return out;
  }
  if (type === "array" && schema.items) {
    return [synthesize(schema.items)];
  }
  if (type === "string") return schema.format ? `<${schema.format}>` : "<string>";
  if (type === "number" || type === "integer") return 0;
  if (type === "boolean") return false;
  if (type === "null") return null;
  return null;
}
