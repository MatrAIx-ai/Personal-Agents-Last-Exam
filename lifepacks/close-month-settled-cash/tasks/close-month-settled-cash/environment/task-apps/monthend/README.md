# Month End

Synthetic single-account checking, invoice payment, rent journal and proposal storage over MCP.
Core owns the clock, access, optimistic versions, retry receipts and persistence. Monetary
fields use USD cents. Rates use basis points. Use a fresh request ID for each write and
retry uncertain writes with the identical arguments. No external delivery, GUI or trading.

Run npm test and npm run example here. The public fixture is a small utility account.
The host supplies accounts, postings, invoices and fund data. The state envelope,
launcher and contribution metadata follow the repository personal App templates.
