# Pixa

Pay-as-you-go image generation from a wallet that recharges itself from the card. Nothing is really drawn or charged.

A simulated App owned by the task `fernhill-pitch`. It follows Core API 1.2.0. Behavior is in `plugin.cjs` and `images.cjs`. The JSON files are written by `authoring/build-apps.cjs`.

| Tool | Effect | What it does |
| --- | --- | --- |
| `pixa.account` | read | Mara's Pixa account: wallet, auto-recharge, prices and today's offers. |
| `pixa.generate` | write | Generate with Pixa: kind "image", or "icon_pack" for 8 matching icons. Paid from the Pixa wallet, which tops itself up from the card when it is empty. Each image comes back as a file object that files.put takes unchanged as its file. Pixa does not save anything to Files. |
