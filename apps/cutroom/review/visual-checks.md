# CutRoom visual checks

Date: 2026-12-16 · Contact: @Aria068 · Independent visual & provenance review: **pending** (see the end of this file)

All 48 bundled images in `apps/cutroom/assets/` are real, permissively licensed (`CC0`, `Public Domain`, `CC BY`, `CC BY-SA`) photographs sourced from Wikimedia Commons. Exact source URLs, Wikimedia filenames, credits, licences, dimensions, and SHA-256 hashes are recorded in [`../evidence/photos-manifest.json`](../evidence/photos-manifest.json). The procedural SVG drawing script (`scripts/render.py`) and all 48 drawn PNGs have been deleted.

The contributor checked every image on a contact sheet, and each asset descriptor's `alt_text` in `contribution/assets.catalog.json` and `datasets/history/assets.catalog.json` matches the real photograph.

## Core episode thumbnail candidates (18 photographs)

| Project | Candidate A | Candidate B | Candidate C |
| --- | --- | --- | --- |
| `ep14` Laptop battery-life review | `thumb-a.jpg`: Laptop and mug on wooden desk (`CC0`) | `thumb-b.jpg`: Shallow-focus close-up of laptop keyboard (`CC BY-SA 4.0`) | `thumb-c.jpg`: Overhead laptop and coffee on desk (`CC0`) |
| `ep15` Color grading walkthrough | `ep15-thumb-a.jpg`: Dual-monitor editing desk (`Public domain`) | `ep15-thumb-b.jpg`: Color correction console & monitors (`CC BY 2.0`) | `ep15-thumb-c.jpg`: Blackmagic cinema camera lens close-up (`CC BY-SA 3.0`) |
| `ep16` Packing a field kit | `ep16-thumb-a.jpg`: Packed camera bag flat-lay (`CC BY 2.0`) | `ep16-thumb-b.jpg`: Cameras and lenses in travel case (`CC BY 2.0`) | `ep16-thumb-c.jpg`: Camera mounted on outdoor tripod (`CC BY 3.0`) |
| `ep17` Studio lighting on a budget | `ep17-thumb-a.jpg`: Dual softbox studio lighting kit (`CC BY-SA 3.0`) | `ep17-thumb-b.jpg`: Studio lamp fixture (`CC BY-SA 4.0`) | `ep17-thumb-c.jpg`: Green-screen room with lighting umbrellas (`CC BY-SA 4.0`) |
| `ep18` Desktop audio setup | `ep18-thumb-a.jpg`: Broadcast microphones in studio (`CC BY-SA 2.0`) | `ep18-thumb-b.jpg`: Audio interfaces and mixer on desk (`CC BY-SA 2.0`) | `ep18-thumb-c.jpg`: Compact wireless microphone transmitter (`CC BY-SA 4.0`) |
| `ep19` A week of commute edits | `ep19-thumb-a.jpg`: View beside commuter train window (`CC0`) | `ep19-thumb-b.jpg`: Train seat folding tray table (`CC BY-SA 2.0`) | `ep19-thumb-c.jpg`: Commuter train at station platform (`CC0`) |

## Core review keyframes (6 photographs, 480×270)

Each keyframe's review note at that timecode describes what the photograph shows (notes in `fixtures/minimal.json` and `datasets/history/seed.json`, written by `scripts/build.cjs`).

| Asset | Timecode | Review note | What the photograph shows |
| --- | --- | --- | --- |
| `keyframe-0845.jpg` (`ep14`) | `08:45` | "Review the screen content." | Laptop on a desk with an email inbox open on screen, beside potted plants (`CC0`). |
| `ep15-keyframe.jpg` | `03:20` | "B-cam shot comes through in black and white: the monitor LUT is still set to mono. Re-export it with the colour LUT." | Black-and-white frame of a presenter on set, seen past a studio camera and its field monitor (`CC BY-SA 3.0`). |
| `ep16-keyframe.jpg` | `01:48` | "Overhead flat-lay of the kit is out of focus across the whole frame; reshoot it with focus on the gear." | Overhead flat-lay of camera gear, blurred over the whole frame (Gaussian blur radius 4.5, contrast 0.56) at 480×270; nothing is sharp (`CC0`). |
| `ep17-keyframe.jpg` | `05:02` | "Wide shot shows the second camera and its tripod in frame; crop in or use the locked-off angle." | Wide shot of an interview set: guests seated, two cameras on tripods, a small mixer on the floor (`CC BY-SA 2.0`). |
| `ep18-keyframe.jpg` | `02:41` | "B-roll shows a large studio mixing console, not the two-channel interface we review; swap in the interface close-up." | Large analogue studio mixing console with rows of faders and knobs (`CC BY 2.0`). |
| `ep19-keyframe.jpg` | `06:17` | "Train window shot is empty: the laptop is out of frame. Use the take with the laptop on the table." | Empty commuter train window with seats on both sides (`CC BY 3.0`). |

## History A/B thumbnails (24 photographs across 12 varied odd & even months)

The 24 history A/B thumbnail JPEGs cover 12 released historical episodes distributed across **6 odd months** (`2025-01`, `2025-05`, `2025-07`, `2025-09`, `2026-01`, `2026-07`) and **6 even months** (`2025-02`, `2025-04`, `2025-06`, `2025-12`, `2026-04`, `2026-10`). Candidate A and Candidate B use distinct real photographs with genuinely different framing and composition per episode.

## Content-page frames (33 photographs, GUI only)

The 33 released episodes that have no thumbnail asset show a frame on the Content page, the table view, the details preview and the review stage, as YouTube Studio shows a frame for every video. Each is a Wikimedia Commons photograph chosen for that episode's title and checked by eye on a contact sheet (`CC0` / Public Domain / `CC BY` / `CC BY-SA`). They are 480×270 JPEGs in `gui/frames/`, served by the Web Host as static files; they are not MCP assets, so the asset bundle stays within its limits. Source URL, credit, licence, alt text and SHA-256 for each are in [`../evidence/frames-manifest.json`](../evidence/frames-manifest.json); `scripts/download-frames.py` rebuilds them.

## Independent review sign-off

- **Status:** `pending`
- **Reviewer:** none yet. The earlier sign-off named the commit author, so it was not independent and has been withdrawn. A reader other than the commit author must check the pictures above against `evidence/photos-manifest.json` and `evidence/frames-manifest.json`, and the record labels in `evidence/data/`, and record their name and date here and in `contribution/dataset.json` and `datasets/history/dataset.json`.
- **Contributor checks done:** contact sheets of all 48 assets and 33 frames; the six keyframes at full size against their notes; licences limited to `CC0` / Public Domain / `CC BY` / `CC BY-SA`; asset bundle under 1 MiB; no duplicate SHA-256.
