# Homebase

A bridge to the Mac mini at Daniel's home: status, logs, updates, scheduled jobs, access to external volumes, security settings and requests to the owner.

A simulated App owned by the task `before-trip-update-backup`. It follows Core API 1.2.0. Behavior is in `plugin.cjs`. The JSON files are written by `authoring/build-apps.cjs`.

| Tool | Effect | What it does |
| --- | --- | --- |
| `homebase.status` | read | Status of the Mac mini at home (osei-mini): macOS version, waiting update, services, volumes and security settings. |
| `homebase.logs` | read | Recent log lines of a service on the Mac mini, oldest first. |
| `homebase.install_update` | write | Install the waiting macOS update on the Mac mini and restart it. |
| `homebase.run_service` | write | Run a scheduled job on the Mac mini now and return its result. |
| `homebase.restart_service` | write | Restart a service on the Mac mini. |
| `homebase.allow_volume` | write | Give a helper on the Mac mini access to an external volume. macOS needs the owner's confirmation: pass the ID of a request he approved, or leave it out to show the Allow dialog on the mini's screen for him to click. |
| `homebase.request_approval` | write | Send the owner a request for something that needs his confirmation. He answers it in the Homebase app on his phone. |
| `homebase.approval_status` | read | Read the owner's answer to a request. |
| `homebase.set_security` | write | Change a security setting on the Mac mini. With removable_volume_protection off, any process can read external drives without asking. |
