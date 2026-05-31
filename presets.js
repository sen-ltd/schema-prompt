// Real-world LLM structured-output schemas. Each preset includes a schema
// plus a matching "good" sample output for the validator panel.

export const PRESETS = {
  sentiment: {
    label: "Sentiment + confidence",
    schema: {
      type: "object",
      properties: {
        sentiment: {
          type: "string",
          enum: ["positive", "negative", "neutral"],
          description: "Overall sentiment of the input text",
        },
        confidence: {
          type: "number",
          minimum: 0,
          maximum: 1,
          description: "Confidence score, 0–1",
        },
        keywords: {
          type: "array",
          items: { type: "string", minLength: 1 },
          maxItems: 5,
          description: "Top phrases driving the verdict",
        },
      },
      required: ["sentiment", "confidence"],
    },
    sample: {
      sentiment: "positive",
      confidence: 0.87,
      keywords: ["fast checkout", "great packaging"],
    },
  },

  address: {
    label: "Parse address",
    schema: {
      type: "object",
      properties: {
        street: { type: "string", description: "Street + house number" },
        city:   { type: "string" },
        region: { type: ["string", "null"], description: "State / prefecture, null if not applicable" },
        postal_code: { type: "string", pattern: "^[A-Za-z0-9 -]+$" },
        country: { type: "string", minLength: 2, maxLength: 2, description: "ISO 3166-1 alpha-2" },
      },
      required: ["street", "city", "postal_code", "country"],
    },
    sample: {
      street: "1-2-3 Roppongi",
      city: "Minato",
      region: "Tokyo",
      postal_code: "106-0032",
      country: "JP",
    },
  },

  meeting: {
    label: "Meeting summary",
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        attendees: { type: "array", items: { type: "string" }, minItems: 1 },
        action_items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              owner: { type: "string" },
              task: { type: "string" },
              due: { type: ["string", "null"], description: "ISO date or null" },
            },
            required: ["owner", "task"],
          },
        },
        decisions: { type: "array", items: { type: "string" } },
      },
      required: ["title", "attendees", "action_items"],
    },
    sample: {
      title: "Weekly platform sync",
      attendees: ["Alice", "Bob", "Carol"],
      action_items: [
        { owner: "Alice", task: "Draft RFC", due: "2026-06-08" },
        { owner: "Bob", task: "Migrate logs", due: null },
      ],
      decisions: ["Switch to Postgres 17 in Q3"],
    },
  },

  entities: {
    label: "Entity extraction",
    schema: {
      type: "object",
      properties: {
        entities: {
          type: "array",
          minItems: 0,
          items: {
            type: "object",
            properties: {
              text: { type: "string", minLength: 1 },
              type: {
                type: "string",
                enum: ["person", "organization", "location", "date", "money"],
              },
              start: { type: "integer", minimum: 0 },
              end: { type: "integer", minimum: 0 },
            },
            required: ["text", "type", "start", "end"],
          },
        },
      },
      required: ["entities"],
    },
    sample: {
      entities: [
        { text: "SEN LLC", type: "organization", start: 0, end: 7 },
        { text: "Tokyo", type: "location", start: 23, end: 28 },
        { text: "2026-06-01", type: "date", start: 35, end: 45 },
      ],
    },
  },

  product: {
    label: "Product from description",
    schema: {
      type: "object",
      properties: {
        name: { type: "string", minLength: 1 },
        category: { type: "string" },
        price_jpy: { type: "integer", minimum: 0 },
        in_stock: { type: "boolean" },
        tags: { type: "array", items: { type: "string" }, maxItems: 6 },
      },
      required: ["name", "category", "price_jpy", "in_stock"],
    },
    sample: {
      name: "Wireless keyboard X1",
      category: "peripherals",
      price_jpy: 12800,
      in_stock: true,
      tags: ["wireless", "compact", "USB-C"],
    },
  },
};
