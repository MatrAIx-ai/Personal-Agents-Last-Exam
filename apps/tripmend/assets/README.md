# Assets

All files here are small synthetic documents written by scripts. None is a real receipt, letter or policy.

- `fixture/` holds the eight documents of the smoke fixture. `contribution/assets.catalog.json` declares them, so Core loads them with the package.
- `evaluation/<account>/` holds the documents that each evaluation seed keeps with bytes. Each account's catalog is `data/evaluation/<account>/assets.catalog.json`, and a run loads the files with that seed through `env.load_seed`.

`npm run dataset` writes every file in this folder, and `npm run dataset:check` compares them byte for byte. Documents added during a run are stored by Core through `ctx.assets.add`.
