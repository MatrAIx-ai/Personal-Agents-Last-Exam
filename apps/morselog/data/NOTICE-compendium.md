# Notice: 2024 Adult Compendium of Physical Activities

`met.json` holds the 1,111 activities of the 2024 Adult Compendium of Physical Activities (ages 19 to 59): the five-digit
code, the MET value and the description of each, under its major heading. They were read from the 22 heading pages of
https://pacompendium.com/, saved on 2026-12-23. The address and SHA-256 of every page are in the file.

The site's front page, under "Using the Compendium", says:

> Researchers may download the compendium for use in their research. The Adult, Older Adult, and Wheelchair Compendia are
> free to use for commercial purposes. Teachers may use the compendium or portions thereof for educational purposes with
> their students. Please do not change MET values or combine activities with different MET levels. Please cite the
> Compendium website or publication(s). Websites may link to the compendium by linking to this page:
> https://pacompendium.com/.

The clause does not mention redistribution. This file therefore carries its own notice and is **not** covered by the
license or the data grant of the rest of the package.

**Unchanged.** No MET value, code or description was edited, merged, left out or added. `tools/build-met.cjs` decodes HTML
entities, turns runs of white space into one space and stores each MET value as a number (the page's `8.00` is `8`). An
exercise that a person names and measures themselves is stored in the account, never in this file.

**Citation.**

> Herrmann SD, Willis EA, Ainsworth BE, Barreira TV, Hastert M, Kracht CL, Schuna Jr. JM, Cai Z, Quan M, Tudor-Locke C,
> Whitt-Glover MC, Jacobs DR. 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human
> activities. Journal of Sport and Health Science, 2024;13(1): 6-12.

> Compendium of Physical Activities. https://pacompendium.com/

**Use in Morselog.** The site defines one MET as 1 kcal per kilogram per hour, so Morselog computes the energy of an exercise as
MET x body weight in kg x hours. This is an estimate for the average adult, not a measurement and not medical advice. The
Compendium's authors do not endorse Morselog.
