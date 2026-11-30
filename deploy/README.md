# Host the judges’ demo

Use one Linux server with Docker Engine, Docker Compose v2, and enough memory for both Vosk models and a Next.js build. A 2-vCPU, 4-GB machine is a starting estimate. The first build needs outbound internet for packages and models. If the app is already behind a hosting platform's gateway, use a host that supports this multi-container stack and persistent certificate storage.

1. Point a DNS A record for the demo hostname at the server's public IPv4 address. Add an AAAA record only if the server also accepts IPv6 traffic.
2. Allow inbound TCP ports 80 and 443 at both the host and the cloud firewall. Copy the project to the server and open its directory.
3. Add a line such as `SITE_DOMAIN=demo.example.com` to a local `.env`, replacing the example with your real hostname. The hosted stack needs only this setting.
4. Start and verify the deployment:

```sh
docker compose -f compose.hosted.yaml up -d --build --wait
docker compose -f compose.hosted.yaml ps
curl --fail https://demo.example.com/healthz
```

Open the real HTTPS address on a phone, allow microphone access, choose **Speak**, and ask for a balance. For an automated check with Node 24+, run `node tests/hosted.mjs https://demo.example.com`. It creates two temporary visitor sessions, confirms one fictional purchase, checks the ledgers are independent, and sends a short synthetic recording to local speech.

Caddy handles certificate issuance and renewal and forwards the original host to the app. Keep the Caddy volumes across upgrades. For startup or DNS issues, run `docker compose -f compose.hosted.yaml logs --tail 100 web yard speech`. To update, copy the new source and repeat the startup command. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

Each browser receives its own seeded practice ledger in memory. A session clears after 30 minutes of inactivity or when the app restarts. The server supports up to 64 simultaneous demo ledgers. The application and speech services are reachable only inside the Compose network. Microphone recordings are processed on the host. Cloud provider credentials and the owner's SQLite file are unnecessary for this deployment. The private yard continues to use the separate setup in the [main README](../README.md#run-a-private-yard).
