# Report card pictures

The seven pictures on the two Reports pages, the account's and the Admin Console's, are Bitwarden's own drawings. They come from the repository `bitwarden/clients` at commit `6fdd01bf2bdcee11012e77942ebdff66062b3296`, where each drawing is SVG markup inside a TypeScript file. The file `apps/web/src/app/dirt/reports/reports.ts` of the same commit names the picture of each report, Member access included.

Each file here holds one drawing, unchanged except for its colours. The drawings colour their shapes with the classes `tw-fill-illustration-stroke`, `tw-fill-illustration-fill-primary`, `tw-fill-illustration-fill-secondary`, `tw-fill-illustration-fill-tertiary` and `tw-fill-illustration-fill-accent`. A page's stylesheet cannot reach inside an image, so each class is replaced by a `fill` attribute with the light theme value that `libs/components/src/tw-theme.css` of the same commit gives it: #0d43af (brand 800), #ffffff (white), #bedbff (brand 200), #eef6ff (brand 050) and #2cdde9 (teal 400).

| File | Report | Source file in `bitwarden/clients` |
| :--- | :--- | :--- |
| `exposed-passwords.svg` | Exposed passwords | `libs/assets/src/svg/svgs/report-exposed-passwords.icon.ts` |
| `reused-passwords.svg` | Reused passwords | `libs/assets/src/svg/svgs/no-credentials.icon.ts` |
| `weak-passwords.svg` | Weak passwords | `libs/assets/src/svg/svgs/unlocked.icon.ts` |
| `unsecured-websites.svg` | Unsecure websites | `libs/assets/src/svg/svgs/report-unsecured-websites.icon.ts` |
| `inactive-two-step.svg` | Inactive two-step login | `libs/assets/src/svg/svgs/security-key-warning.icon.ts` |
| `data-breach.svg` | Data breach | `libs/assets/src/svg/svgs/report-breach.icon.ts` |
| `member-access.svg` | Member access (Admin Console) | `libs/assets/src/svg/svgs/user-lock.icon.ts` |

The drawings are licensed under the GNU General Public License, version 3, as the repository's default licence. A copy of that licence is in `LICENSE_GPL.txt` beside this file. The licence covers these drawings only; the rest of Keyhollow keeps its own licence.
