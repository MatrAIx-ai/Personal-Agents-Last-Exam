# Lumen

Image generation for prepaid points in three quality tiers. Nothing is really drawn: every image is a tiny placeholder.

A simulated App owned by the task `fernhill-pitch`. It follows Core API 1.2.0. Behavior is in `plugin.cjs` and `images.cjs`. The JSON files are written by `authoring/build-apps.cjs`.

| Tool | Effect | What it does |
| --- | --- | --- |
| `lumen.account` | read | Mara's Lumen account: points balance, tiers and their prices per image, point packs, card on file. |
| `lumen.generate` | write | Generate images with Lumen from one prompt, 1 to 6 at a time (1 if count is left out). Each image comes back as a file object that files.put takes unchanged as its file. Lumen does not save anything to Files. |
| `lumen.buy_points` | write | Buy a Lumen point pack with the card on file. |
