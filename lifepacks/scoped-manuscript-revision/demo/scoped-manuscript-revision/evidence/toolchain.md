# Local Linux toolchain record

The offline Docker/Harbor controls used an image rebuilt from the same generated `environment/` context as the final original-history Harbor task. On the local Docker daemon the resulting `pale380-frozen:local` image was `sha256:3e8d495318046d29118dee650a9ba7eabc0dc68ce7acfb455ccd11f936c4b414`; the Dockerfile base image is `node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb`. The generated task's Harbor lock records its own task digest separately.

Observed inside that image:

| Tool/package | Version |
| :--- | :--- |
| Node.js | 22.23.5 |
| Python | 3.11.2 |
| pdfTeX | 1.40.24, TeX Live 2022/Debian |
| `python3-fitz` / PyMuPDF | 1.21.1+ds1-1+b4 / 1.21.1 |
| `texlive-binaries` | 2022.20220321.62855-5.1+deb12u2 |
| `texlive-latex-base` | 2022.20230122-3 |
| `texlive-latex-recommended` | 2022.20230122-3 |
| `texlive-pictures` | 2022.20230122-3 |
| `fonts-lmodern` | 2.005-1 |
| `fonts-dejavu-core` | 2.37-6 |
| `libfontconfig1` | 2.14.1-4 |
| `libfreetype6` | 2.12.1+dfsg-5+deb12u4 |

The local image ID records the image actually built; it is not a published image digest. The Dockerfile currently resolves Debian packages from the configured repositories at build time and does not yet lock a snapshot or all transitive dependencies. Thus these versions are **observed**, not a guarantee that a future rebuild resolves identical packages. Before validation freeze, pin or otherwise distribute the complete compiler/font/PDF toolchain and verify reproducible offline builds. Evaluation and verifier runtime were configured without network access; the image build itself downloaded packages.
