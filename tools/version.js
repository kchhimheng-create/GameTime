"use strict";
/* Run after changing anything in css or js: node tools/version.js
   Puts a version, worked out from those files, on every link to them in the pages. A refresh then always loads
   files that belong together, instead of old ones the browser saved. The rule tests fail if this was forgotten. */
const fs = require("node:fs"), path = require("node:path"), root = path.join(__dirname, "..");
const pages = () => fs.readdirSync(root).filter(f => f.endsWith(".html"));
const version = () => {
  const hash = require("node:crypto").createHash("sha256");
  for (const dir of ["css", "js"]) for (const f of fs.readdirSync(path.join(root, dir)).sort()) if (/\.(css|js)$/.test(f)) hash.update(f).update(fs.readFileSync(path.join(root, dir, f)));
  return hash.digest("hex").slice(0, 8);
};
const stamp = (html, v) => html.replace(/((?:href|src)="(?:css|js)\/[\w.-]+\.(?:css|js))(?:\?v=\w*)?"/g, `$1?v=${v}"`);
module.exports = { root, pages, version, stamp };
if (require.main === module) {
  const v = version();
  for (const p of pages()) { const f = path.join(root, p); fs.writeFileSync(f, stamp(fs.readFileSync(f, "utf8"), v)); }
  console.log("version", v);
}
