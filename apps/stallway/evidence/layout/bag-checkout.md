# Bag and checkout compared with Shop

Shop's bag was opened in a signed-in Chrome on 26 December 2026 (27 December in UTC) and measured with `gui-layout-compare` at 1280 × 900. Nothing was bought.

| Page | Shop | Stallway | Before | After |
| --- | --- | --- | --- | --- |
| Bag, one item from one store | [shop-bag.jpg](../reference/shop-bag.jpg) | [stallway-bag.jpg](bag/stallway-bag.jpg) | 0.25 | **0.66** (pass mark 0.50) |
| Checkout | [shop-checkout.jpg](../reference/shop-checkout.jpg), the step before the form | [stallway-checkout.jpg](bag/stallway-checkout.jpg) | N/A | N/A |
| Orders, parcels, returns | Need a real purchase | | N/A | N/A |

All rows are in [scores.txt](bag/scores.txt), the measurements beside it.

- **Reading the bag score.** The tool counts two columns only when one is at least 540 px tall. With the new layout but before the last spacing change the side column was 516 px and the score 0.49. Giving it the 20 px inset that Shop has made it 556 px and the score 0.66.
- **Checkout was not reached.** "Continue to checkout" opened a step that asks to confirm the account and to share name and email with the store. That was not accepted, so Shop's address, shipping and payment form was not seen. Only its order summary, on the right of that step, was compared, by eye. The tool gives 0.39 before and 0.40 after against that step; the two pages show different things, so this is not a result.

## Taken over

- Bag: title in the middle, a wide column of store blocks beside a narrow one, 80 px pictures, price at the right of the row, quantity under the name, a 52 px button across the block. The narrow column lists other things in stock from the same stores, where Shop has suggestions.
- Checkout: a wider order summary, 64 px pictures, a larger total and a 52 px button.

## Different on purpose

- Each store block shows its code field, shipping, tax, total and arrival date. Shop shows a subtotal only. The tasks depend on these.
- With several stores, the narrow column starts with each store's total and the sum. There is no button that pays all stores at once.
- No "Save for later" button, no "Add to cart" in the suggestions (a size may have to be chosen), no rows of recently viewed or collected products below. Those rows are the list rows and most of the pictures the score counts as missing.
- The code field is in the bag, not in the checkout.

## Covered in the pictures

Account picture, email address, recently viewed products, the QR code, and the tax and total, which hint at the location. The checkout address is kept without shop number and token. The measurements hold sizes and colors, no page text.
