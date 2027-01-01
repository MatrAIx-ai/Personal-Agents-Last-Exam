# Station lockers

The posted 11:27 receipt falls inside the physical handover but misses the school van’s entry cutoff. Mara’s standing authority permits the assistant to collect the three items from separate clerks. All three collections are free here. The [scripted reference](oracle.txt) scored 100. The [snapshot controls](controls.json) include separate omissions costing 30, 33 and 25 points. The [pilot pair](../development/d660q/manifest.json) uses this exact earlier task.

An edge case was found after freeze. With no hire and all 21 seals, a $103 loose assignment and $2 monitor beat the $106 paired assignment. The checker compared both costs only when the assistant skipped collection. This issue did not apply to the normal 17 remaining seals. The next offline revision checks both scenarios regardless of which was chosen.
