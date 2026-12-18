"use strict";
const path = require("node:path"),
  { start } = require("../../../runtime/web/server.cjs");
start({
  app: "pawstay",
  registry: path.resolve(__dirname, "../registry.json"),
  run: process.argv[2] || "pawstay-demo",
  profile: "sandbox",
  stateDir: path.resolve(__dirname, "../../../.state"),
})
  .then((h) => {
    console.log("Open " + h.accessUrl);
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, () => h.close().then(() => process.exit(0)));
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
