const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

assert.match(app, /M275 270 C275 215/,
  "Parallel leaves must be vertical so x motion bends them rather than stretching them axially.");
assert.match(app, /const parasitic = 3 \* actualTravel \*\* 2 \/ \(5 \* v\.L\)/,
  "Parallel motion must calculate and animate the parasitic Z shift.");
assert.match(app, /translate\(\$\{dx\} \$\{dz\}\)/,
  "The moving platform must include both X travel and Z parasitic motion.");
assert.match(app, /rotate\(\$\{rotation\} \$\{pivotX\} \$\{pivotY\}\)/,
  "The cross-spring moving body must rotate about the blade intersection.");
assert.match(app, /p \* v\.travel \/ v\.radius \* 180 \/ Math\.PI/,
  "Tangential leaf travel must be converted to stage rotation using theta = delta / r.");
assert.doesNotMatch(app, /foldedLeaves\(dx,dy\)/,
  "The three-leaf stage must not use the old translational motion model.");
assert.match(app, /M360 270 C300 225/,
  "The quasi-zero buckled leaf must connect the fixed base to the moving carrier.");
assert.match(app, /data-dialog-cancel/,
  "Custom material dialogs must expose a validation-independent cancel action.");

console.log("All schematic motion contract checks passed.");
