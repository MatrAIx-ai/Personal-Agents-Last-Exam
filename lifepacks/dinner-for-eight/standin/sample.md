# Local grocery stand-in

This synthetic Core plugin uses the local registry name `freshcart`. It supports saved baskets and delivery slots in a single household sandbox.

In the standalone example Remy Stone has a breakfast basket of loose tea and two blueberry scones. On November 18, 2026 at 09:00 Pacific, `freshcart.cart.get` and `freshcart.stores.windows` show the breakfast basket and brunch slot. Preview that slot for a quote of 1,350 cents including delivery. No payment or delivery happens outside the simulator.

The App exposes only baskets with open slots. An infrastructure seed can replace the sample data.
