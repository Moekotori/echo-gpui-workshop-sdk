# Rust SDK for the local ECHO Core

The SDK export includes [`echo-client`](echo-client/) and [`echo-protocol`](echo-protocol/). They connect to an independent Core that the user runs on the same machine. The database path selects the Core's discovery record. The client communicates with that Core over local IPC.

Add a path dependency after extracting the SDK or checking out a published SDK tag.

```toml
[dependencies]
echo-client = { path = "vendor/echo-sdk/rust/echo-client" }
```

```rust
use echo_client::Client;
use std::{io, path::PathBuf};

pub async fn read_core(database: PathBuf) -> io::Result<()> {
    let core = Client::new(database);
    let _snapshot = core.status().await?;
    let mut updates = core.subscribe().await?;
    let _first_update = updates.next().await?;
    Ok(())
}
```

`Client::workshop_host` calls the running Core's Workshop commands. Query `host.describe` to find the available capabilities. Use `Client::in_zone` to select a zone with `echo_protocol::ZoneId`. Track results, queue revisions, and IPC frame types live in `echo-protocol`. Match the SDK to the installed Core release when relying on version-specific IPC operations. For a device on another machine, use [Echo Link](../echo-link/README.md).

The SDK ZIP includes `echo-corectl` for Windows x64 and Linux x64. The Linux build targets the Steam Linux Runtime 4 environment. On other supported targets, or to compile a local copy, run this in the SDK directory.

```sh
cargo build --release --manifest-path rust/echo-client/Cargo.toml --bin echo-corectl
```

Point `ECHO_CORECTL` or the JavaScript client's `executable` option at the resulting controller. For other languages, [the controller's JSON-lines interface](../README.en.md#standalone-applications) is available over standard input and output.
