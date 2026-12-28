# HomeLink

Task-scoped Core 1.6.0 service for a fictional phone subscription. The LifePack adapter adds this package to the isolated build registry. Use the Agent MCP tools in tools.json. Writes require expected_version from a current read and a unique request_id. Core records read audits, checks versions and deduplicates retries. Each successful result contains receipt, status, app_id and version.

Only Infra can apply homelink.day events. They must match the next scheduled day. No live customer account, telephone number, payment or external communications are used. See the package README for replay commands and the service contract.
