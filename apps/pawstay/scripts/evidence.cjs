"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { execFileSync } = require("node:child_process");
const app = path.resolve(__dirname, ".."),
  repo = path.resolve(app, "../.."),
  sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
function sourceManifest() {
  const files = [];
  function walk(dir) {
    for (const item of fs
      .readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      if (dir === app && item.name === "evidence") continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) walk(full);
      else
        files.push({
          path: path.relative(app, full).split(path.sep).join("/"),
          ...(item.name.endsWith(".jpg")
            ? { sha256: sha(fs.readFileSync(full)) }
            : {
                sha256_lf: sha(
                  fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n"),
                ),
              }),
        });
    }
  }
  walk(app);
  return {
    normalization:
      "JPEG bytes as stored, UTF-8 text with CRLF normalized to LF; evidence outputs excluded to avoid self-reference",
    sha256: sha(JSON.stringify(files)),
    files,
  };
}
function main() {
  const source = sourceManifest(),
    manifest = {
      app: "pawstay",
      app_version: "1.0.0",
      approved_proposal_commit: "2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2",
      candidate_runtime_revision: "40393ae0b3678ed39435542f184b6b4c48c08ea4",
      runtime_version: "1.6.0",
      core_api: "1.2.0",
      web_host: "runtime/web/server.cjs",
      git_head: execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: repo,
        encoding: "utf8",
      }).trim(),
      source,
    };
  fs.writeFileSync(
    path.join(app, "evidence/manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      source_sha256: source.sha256,
      files: source.files.length,
    }),
  );
}
if (require.main === module) main();
module.exports = { sourceManifest };
