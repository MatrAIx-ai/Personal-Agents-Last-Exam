# Damage photo on a new repair

The customer can select one JPEG or PNG (up to 12 MiB), check the compressed preview and remove it before submitting. The browser sends only the preview as a JPEG. Its longest side is at most 960 pixels and it fits in 12 KiB. The original filename and EXIF metadata do not accompany the picture. A close-up works best. The account still shares Core’s 1 MiB attachment budget. Removing the photo allows a text-only request if that quota has been reached.

| Before submission | Saved repair |
| --- | --- |
| ![Optional photo preview](preview.png) | ![Submitted image on repair 033](saved.png) |

These are transfer tests using the same [licensed Q12 textile reference](../../dataset/photos/README.md#ruth) in every account. They do not establish the realism or provenance of the historical photos. The native file chooser follows the browser locale.

## Readback

The optional `damage_photo` argument on `mendline.intake.create` takes canonical base64 JPEG data and its SHA-256 digest. The new job carries only a `damage_asset_id`. Read it with `mendline.status.get` and pass that ID as `asset_id` alongside the job’s `item_id` to `mendline.attachment.describe`. The parent remains the authorized textile under the existing registration. Core imports the attachment in the same transaction as the intake. Other visits do not inherit the photo. No image is included in outgoing notices.

## Reproduction

From the app directory, run `PALE_MENDLINE_DAMAGE_SCREENSHOTS=/tmp/mendline-upload node tests/damage-browser.cjs` with Chrome configured as for the other browser checks. See [four-account results](replay.json).

The 390 px browser test rejects a broken file, selects then removes a PNG, and submits a JPEG. It compares the transmitted bytes with the Agent read, compares the preview pixels with the displayed repair after reload and checks the digest again after server restart. A repeated request creates no second job. A wrong digest leaves the job list intact. Reading through another item fails. Reset removes the new job and its picture. In Devin’s account, the replay submits additional photos on separate visits until the next image would exceed the actual free space. That submission must fail without creating a repair.
