const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

for (const id of ["workspace-folder", "new-workspace-folder", "saved-configuration", "save-configuration", "load-configuration", "delete-configuration"]) {
  assert.match(html, new RegExp(`id="${id}"`), `Workspace UI must include #${id}.`);
}
assert.match(app, /const WORKSPACE_KEY = "flexure-workspace-v1"/, "Workspace data must use a versioned local-storage key.");
assert.match(app, /fields: Object\.fromEntries\(type\.fields\.map/, "Saved configurations must capture all mechanism fields.");
assert.match(app, /slider: Number\(el\.slider\.value\)/, "Saved configurations must capture the illustrated operating point.");
assert.match(app, /material: type\.noMaterial \? null : \{ presetId:/, "Saved configurations must include a material snapshot.");
assert.match(app, /currentType = config\.type;[\s\S]*buildInputs\(\);[\s\S]*el\.slider\.value =/, "Loading must restore mechanism, geometry, and operating point.");
assert.match(app, /config\.folderId === folderId \? \{ \.\.\.config, folderId: DEFAULT_FOLDER\.id \}/, "Removing a folder must preserve its configurations in My designs.");
assert.match(app, /data-workspace-cancel/, "The workspace dialog must support validation-independent cancellation.");

console.log("All saved-workspace interaction contract checks passed.");
