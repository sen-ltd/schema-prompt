// Tiny JSON Schema validator focused on the constructs that matter for
// LLM structured-output validation. Not a full Draft 7/2020-12 impl —
// covers: type, properties, required, items, enum, const, minimum,
// maximum, minLength, maxLength, pattern, minItems, maxItems.
//
// Pure module. Tests pass synthetic schemas + data.

export function validate(schema, data, path = "$") {
  const errors = [];

  if (schema.const !== undefined && !deepEqual(data, schema.const)) {
    errors.push({ path, message: `must equal ${JSON.stringify(schema.const)}` });
    return errors;
  }

  if (schema.enum) {
    if (!schema.enum.some((v) => deepEqual(data, v))) {
      errors.push({ path, message: `must be one of ${JSON.stringify(schema.enum)}` });
      return errors;
    }
  }

  const t = expectedType(schema);
  if (t && !typeMatches(t, data)) {
    errors.push({ path, message: `expected ${t}, got ${actualType(data)}` });
    return errors;
  }

  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push({ path, message: `${data} < minimum ${schema.minimum}` });
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push({ path, message: `${data} > maximum ${schema.maximum}` });
    }
  }

  if (typeof data === "string") {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push({ path, message: `length ${data.length} < minLength ${schema.minLength}` });
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push({ path, message: `length ${data.length} > maxLength ${schema.maxLength}` });
    }
    if (schema.pattern) {
      try {
        if (!new RegExp(schema.pattern).test(data)) {
          errors.push({ path, message: `does not match /${schema.pattern}/` });
        }
      } catch {
        errors.push({ path, message: `schema pattern is invalid regex` });
      }
    }
  }

  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push({ path, message: `${data.length} items < minItems ${schema.minItems}` });
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push({ path, message: `${data.length} items > maxItems ${schema.maxItems}` });
    }
    if (schema.items) {
      data.forEach((item, i) => {
        errors.push(...validate(schema.items, item, `${path}[${i}]`));
      });
    }
  }

  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    const required = schema.required || [];
    for (const key of required) {
      if (!(key in data)) {
        errors.push({ path: `${path}.${key}`, message: "required property missing" });
      }
    }
    const props = schema.properties || {};
    for (const [key, sub] of Object.entries(props)) {
      if (key in data) {
        errors.push(...validate(sub, data[key], `${path}.${key}`));
      }
    }
  }

  return errors;
}

function expectedType(schema) {
  if (schema.type) return schema.type;
  if (schema.properties) return "object";
  if (schema.items) return "array";
  return null;
}

function actualType(data) {
  if (data === null) return "null";
  if (Array.isArray(data)) return "array";
  return typeof data;
}

function typeMatches(expected, data) {
  if (Array.isArray(expected)) return expected.some((t) => typeMatches(t, data));
  switch (expected) {
    case "null": return data === null;
    case "array": return Array.isArray(data);
    case "object": return data !== null && typeof data === "object" && !Array.isArray(data);
    case "integer": return typeof data === "number" && Number.isInteger(data);
    case "number": return typeof data === "number";
    case "string": return typeof data === "string";
    case "boolean": return typeof data === "boolean";
    default: return false;
  }
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const ak = Object.keys(a), bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    return ak.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}
