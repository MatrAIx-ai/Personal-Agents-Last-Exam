# Label records and their check

[`label-data.json`](label-data.json) holds what the pages show about each of the twelve medications: the exact name, strength and form of the App's drug, the cited DailyMed label (set ID and version), short exact quotes about the medication's appearance with the section each comes from, the product data of the label's "INGREDIENTS AND APPEARANCE" table for that strength, and either one simple drawing (eight medications) or the reason why there is none (four medications). The browser acceptance checks that the pages show exactly these records. This package has no copies of the label pages: only the short quotes, with their source.

[`check-labels.py`](check-labels.py) compares `label-data.json` with saved copies of the twelve label pages and with the App's own data (`fixtures/minimal.json`, `dataset/base.json` and `dataset/full.json`): the IDs, names, strengths, forms and citations, each label's version, every quote and its section, the product data, which medications have a drawing and its shape, and that no company name from a label appears in the records, apart from one exception ("TARO", in warfarin's quoted imprint). It only reads local files and makes no network request.

## How to run it

You need Python 3 and a browser.

1. Make an empty folder, for example `pages`.
2. Open each of the twelve pages in the table below. Its address is also the `url` in the medication's `link` in `label-data.json`.
3. Save the page's HTML source as `pages/<drug_id>.html`, for example `pages/d-warfarin-5.html`.
4. From `apps/mendwell-pharmacy`, run:

   ```sh
   python3 -I evidence/labels/check-labels.py pages --app .
   ```

If all twelve match, it prints one line for each medication and "Everything matches.", and ends with exit code 0. Otherwise it lists each problem and ends with exit code 1.

**The public page always shows the label's current version, which can be newer than the cited one.** Then the check names the medication and both versions, and compares nothing more from that page. It still checks the other pages, and ends with exit code 1. A page with another version can't confirm the quotes, but that doesn't mean they're wrong. The label archive offers older versions only as file downloads, so the records and the pages link to the current page and name the version as plain text.

## The twelve pages

All were read on 2026-12-01, and each showed the cited version. A page saved later can have another SHA-256 even when the label hasn't changed.

| Medication | Cited version | Page | SHA-256 of the page that was read |
| --- | --- | --- | --- |
| `d-atorvastatin-40` | 14 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4e06b20d-cc5d-46eb-991b-5972248de3af | `2ef21a4c0b92e0b99e7eeb3ab1eed836afc4b9155191584d196ed5cc78d79625` |
| `d-donepezil-5` | 16 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=76bf638e-dbde-418e-8977-1caf009990bc | `161e455759aa367984d00cc50bf0e106fe4e5ed49c2c7d04a18beb53732d2e52` |
| `d-warfarin-5` | 15 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8ad881e0-ca41-42ad-9d7d-eb85b3a30af0 | `e6a389c49682003bb8a2daa3276300de85b84a80c95b729237747e3a85b07e14` |
| `d-lisinopril-10` | 27 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0e6364a4-6d66-4151-8197-d45e2a762895 | `7226b23d3d233e9feec3403c15d6af66666de4dc42011afda45f106a8574101c` |
| `d-levothyroxine-50` | 10 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4ddcaec1-a58f-340b-9bc1-bbe048b8c885 | `c84d547f823a43ba8461a202004d53a7ba121ea1756078856b92185a46dd811c` |
| `d-sertraline-50` | 28 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=42120ff8-b353-4632-9ea9-54de9a698724 | `97fe722fd3a9d19301c76fc9edcc08858fbe683b6d1a2395d3f8983166402d09` |
| `d-omeprazole-20` | 7 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c5af5f4b-17be-7245-b281-f27c87831242 | `33135472de0b5b99aa00e9ffd39302a83d89fc8a80bf959d4718adbe021fe352` |
| `d-metformin-500` | 7 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2387a618-24d8-4813-aa83-9114edb35374 | `d226b12b1479df1b4b2bf3060e60f284bfaeb08e1afa4246e4933a9017e82c63` |
| `d-amlodipine-5` | 29 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=003dd1ec-16f8-4f96-b6a8-c4689d35892a | `75c9d8782fd13c17f031821991e3a7161e65fb78671d4adcf52777c1a8ded020` |
| `d-albuterol-90` | 16 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7bb5b6dd-9105-4ee7-b205-ed79cf4b371b | `81dcebd2c454f6b8f3cac250e63f75d53fe5ed63d0171c76a9b3950a1321fab2` |
| `d-amoxicillin-250-5` | 2 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ce26893-c7a1-47e9-98f9-f5d998cac418 | `d1127a6ff3a07df651dc6d89be44025ad488ecf2a555f1b16d6cfb817e338e45` |
| `d-montelukast-4` | 22 | https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba42b0a9-83f1-4283-a853-f99cdd0761b9 | `b6148550409316f954a8b28e76170b4a94ece501885f297b17deaf1c5cc73e7c` |

On 2026-12-01 the check printed "Everything matches." against these twelve pages, with exit code 0.

## Where the sources differ

Where the label page and other sources differ, the saved page counts.

- **Omeprazole:** in section 16 of its label (and in section 3), a picture stands between "imprinted on cap" and "and on body 'R158'". The records quote the text on each side of it as two exact quotes, and the page adds a note about the picture; no quote runs across it.
- **Metformin:** section 16 puts "10" on a line of its own after the sentence, so it isn't clear what it belongs to. Only the product data is quoted.
- **Levothyroxine:** one quote is a table row, with its three cells joined by spaces. Section 16 says "caplet" and the product data says "CAPSULE"; the drawing uses a capsule.
- **Warfarin:** its label calls the shape both oval and capsule-shaped, so it has only text. Its quoted imprint keeps "TARO", part of the name of the manufacturer that the label gives after "Mfd. by:", so that the quote stays complete.
- **Sertraline:** the page lists two products of this strength with the same product data, so the records list that appearance once.

- **Amlodipine, albuterol and amoxicillin:** amlodipine's label lists three appearances for this strength, albuterol's names parts and some colors but no shapes, and amoxicillin's describes only the mixed suspension, so they have only text too.

The records leave out flavors, NDC codes and the label's revision date, which aren't part of the appearance.
