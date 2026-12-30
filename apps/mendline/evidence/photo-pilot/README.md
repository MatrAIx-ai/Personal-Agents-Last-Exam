# Historical image pilot

See [the current gallery](../../dataset/photos/README.md) for all 96 replacement photos and licenses.

This superseded pilot added one original generated quilt image with two views:
whole textile and a close-up of loose cuff stitches. It is reused only for that
same synthetic textile in the smoke fixture and Ruth's historical partition.
It is not a real customer's photo, evidence of a later repair, or completion of
the other 47 textiles' image coverage.

[Provenance and prompt](https://github.com/XuanmiaoG/Personal-Agents-Last-Exam/blob/8a3c50eee1369278d344e3edc4c05cdcde0952f8/apps/mendline/dataset/photos/provenance.json) record the generation
and JPEG-only encoding. No image was scraped from a customer/forum account.
MIME types now support PNG and JPEG through the same parent-item authorization.
The page automatically displays the image, with its initial-condition limitation;
it does not derive current custody or treatment from old image pixels.

Reproduction:

```sh
python3 apps/mendline/dataset/build_media.py
node apps/mendline/tests/media.cjs
node apps/mendline/tests/dataset-import.cjs
node runtime/cli.cjs verify --app apps/mendline
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser-routes.cjs
```

[Media report](media.json) checks exact PNG/JPEG bytes/MIME and hashes, cross-run
isolation, denied parent access, corrupt bytes and reset. [Browser routes](routes.json)
check actual image decoding at 1536×1024, automatic display, caption and responsive
layout. Screenshots are full-page captures at 1440×1000 and 390×1000. Chrome
158.0.8127.108, Core 1.6.0 / API 1.2.0 on base `4d815e7` plus Mendline registration.
The complete 23-check workflow browser run, 73 business tests, four partition
imports and 60 Core checks also passed locally after JPEG support was added.

## CI findings for preceding revision 76ddcc4

Base compatibility, business Web Host, Lyra reference, and public-runtime Node
18/22 checks passed. LifePack Node 18/22 and Harbor smoke failed because the
unrelated example pins the whole runtime source, which changes when Mendline's
resource registration is present. Logs explicitly report `pale-runtime: source
integrity mismatch`; see [run 47299695491](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/actions/runs/47299695491).
The example manifest remains untouched. Contribution readiness separately still
requires review and a final implementation submission for the current commit.

The [layout capture](../layout/README.md) is **incomplete**: the real public repair
URL served maintenance. It is retained as a failed expected capture, not scored
as a successful reference or omitted as N/A.
