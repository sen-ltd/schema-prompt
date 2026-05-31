import { buildPrompt, buildExample } from "./prompt.js";
import { validate } from "./validate.js";
import { PRESETS } from "./presets.js";

const $ = (id) => document.getElementById(id);

let currentSchema = null;

function updateFromSchema() {
  const text = $("schemaIn").value;
  let schema;
  try {
    schema = JSON.parse(text);
    $("schemaError").hidden = true;
  } catch (e) {
    $("schemaError").hidden = false;
    $("schemaError").textContent = `❌ ${e.message}`;
    return;
  }
  currentSchema = schema;
  $("promptOut").textContent = buildPrompt(schema);
  $("exampleOut").textContent = buildExample(schema);
  validateOutput();
}

function validateOutput() {
  const text = $("outputIn").value.trim();
  const target = $("validResult");
  if (!currentSchema) {
    target.innerHTML = `<div class="valid-empty">Load a schema first.</div>`;
    return;
  }
  if (text === "") {
    target.innerHTML = `<div class="valid-empty">Paste the LLM's JSON response above.</div>`;
    return;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    target.innerHTML = `<div class="valid-bad">
      <div class="valid-head">❌ Not valid JSON</div>
      <div class="valid-detail">${escapeHtml(e.message)}</div>
    </div>`;
    return;
  }
  const errors = validate(currentSchema, data);
  if (errors.length === 0) {
    target.innerHTML = `<div class="valid-good">
      <div class="valid-head">✅ Output conforms to schema</div>
      <div class="valid-detail">All ${countProps(currentSchema)} field constraints satisfied.</div>
    </div>`;
  } else {
    target.innerHTML = `<div class="valid-bad">
      <div class="valid-head">❌ ${errors.length} violation${errors.length === 1 ? "" : "s"}</div>
      <ul class="valid-list">
        ${errors.map((e) => `<li><code>${escapeHtml(e.path)}</code> — ${escapeHtml(e.message)}</li>`).join("")}
      </ul>
    </div>`;
  }
}

function countProps(schema) {
  if (!schema.properties) return 0;
  let count = Object.keys(schema.properties).length;
  for (const sub of Object.values(schema.properties)) {
    if (sub.properties) count += countProps(sub);
  }
  return count;
}

function loadPreset(id) {
  const p = PRESETS[id];
  if (!p) return;
  $("schemaIn").value = JSON.stringify(p.schema, null, 2);
  $("outputIn").value = JSON.stringify(p.sample, null, 2);
  updateFromSchema();
}

function escapeHtml(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function attach() {
  $("schemaIn").addEventListener("input", updateFromSchema);
  $("outputIn").addEventListener("input", validateOutput);
  for (const btn of document.querySelectorAll(".preset")) {
    btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
  }
  $("copyPromptBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("promptOut").textContent);
      $("copyPromptBtn").textContent = "Copied!";
      setTimeout(() => ($("copyPromptBtn").textContent = "Copy prompt"), 1200);
    } catch {
      $("copyPromptBtn").textContent = "Copy failed";
    }
  });
}

attach();
loadPreset("sentiment");
