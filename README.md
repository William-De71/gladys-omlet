# Gladys Omlet

**English** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md)

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/William-De71/gladys-omlet?sort=semver)](https://github.com/William-De71/gladys-omlet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-omlet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-omlet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Omlet for Gladys Assistant](cover.jpg)

[Gladys Assistant](https://gladysassistant.com) external integration for **Omlet Smart Coop** devices: the automatic chicken coop door and its light, the coop fan and the feeder. It uses the official Omlet API with your own API key, and adds scene triggers (door opened or closed by its schedule, fault, low battery…), scene actions (including the door schedule) and dashboard widgets.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Not affiliated with Omlet. **Not tested with a real Omlet device yet**: the requests follow the official Omlet developer documentation and its OpenAPI document; the fields it does not describe (fan, feeder, serial, connectivity) follow the Home Assistant integration [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant).

## Features

- **One device per Omlet device**: coop door (open / close / stop, open or closed, state, fault, light level), Coop Light, Smart Coop Fan (on / off, coop temperature and humidity), Smart Feeder (open / close, feed level, fault), battery.
- Every device read in **one request** every 1 to 15 minutes; a command is queued by the Omlet cloud, shown "on its way", and followed by readings 30 s, 2, 5 and 10 minutes later.
- **7 scene triggers**, **3 scene actions** and **2 dashboard widgets** (below), a **Test the connection** button.
- Optional **instant updates** through a Gladys Plus webhook: an event only brings the next reading forward, its content is never trusted.
- Four languages everywhere: English, French, German, Spanish.

## How it works

![Architecture: Gladys talks to the integration container, which reads the Omlet cloud and queues commands there; the devices pick them up at their next check-in (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[gladys-omlet container]
  I -- "devices, changed states, scene events, widgets" --> G
  I -- "GET /device every 1-15 min (Bearer API key)" --> O[Omlet API]
  I -- "POST /device/{id}/action/{action}, PATCH configuration" --> O
  O -- "queued until the next check-in (2-10 min)" --> H[Coop door, fan, feeder]
  O -. "optional webhook through Gladys Plus" .-> G
  S[(/data/state.json)] -- "last values the triggers compare" --> I
```

From a command to a scene:

```mermaid
sequenceDiagram
  participant U as User
  participant G as Gladys
  participant I as Integration
  participant O as Omlet API
  participant D as Coop door
  I->>O: GET /device (every device)
  O-->>I: Coop door open, battery 83 %, schedule light 15 / 17:45
  I->>G: discovered devices
  U->>G: Discover, add "Coop door"
  G->>I: device created
  I->>G: door open, light level 42, battery 83…
  U->>G: close the door
  G->>I: setValue
  I->>O: POST /device/…/action/close (queued)
  I->>G: widget badge "on its way"
  D->>O: check-in (2-10 min later), closes
  I->>O: follow-up reading
  I->>G: door closed (no trigger: Gladys asked for it)
  Note over D: in the evening, the door closes by its own schedule
  I->>O: GET /device
  I->>G: scene event door_closed
  G->>G: the scene sends "The hens are locked in"
```

### Transport

`transports: ["cloud"]`: every request goes to `x107.omlet.co.uk` with your API key. Omlet publishes no local API. `/data` keeps the last values the scene triggers compare. With Gladys Plus, the webhook URL Gladys builds can be pasted in the Omlet developer console for instant updates.

## Devices and features

| Feature                     | Category / type                         | Unit       | Writable |
| --------------------------- | --------------------------------------- | ---------- | -------- |
| Coop door                   | `shutter` / `state`                     | open/close | yes      |
| Door closed                 | `opening-sensor` / `binary`             | 1 closed   | no       |
| Door state                  | `text` / `text`                         | —          | no       |
| Door fault                  | `text` / `text`                         | —          | no       |
| Light level                 | `light-sensor` / `integer`              | 0–100      | no       |
| Coop light                  | `light` / `binary`                      | on / off   | yes      |
| Feeder                      | `shutter` / `state`                     | open/close | yes      |
| Feeder closed               | `opening-sensor` / `binary`             | 1 closed   | no       |
| Feed level                  | `level-sensor` / `liquid-level-percent` | %          | no       |
| Feeder fault                | `text` / `text`                         | —          | no       |
| Fan                         | `switch` / `binary`                     | on / off   | yes      |
| Coop temperature / humidity | `temperature-sensor`, `humidity-sensor` | °C, %      | no       |
| Battery                     | `battery` / `integer`                   | %          | no       |

A coop door with its light gets 7 features, a fan 4, a feeder 5. The external id comes from the serial of the device (`deviceSerial`, else `deviceId`), never from its name. The light level is Omlet's own 0–100 scale: Gladys only takes lux for a light sensor, so it has no unit.

## Scene triggers, actions and widgets

![Generated illustration of the two widgets: the chicken coop with its badges and the Open / Close buttons, and the connection to the Omlet API — not a screenshot](docs/assets/widgets.en.png)

Widgets:

- **Chicken coop**: a badge per device (open, closed, on its way, fault, offline) and since when the door is open or closed, details on tap (schedule, light level, battery, Wi-Fi, overnight sleep), **Open** / **Close** for every door of the widget after a confirmation, **Refresh**. Settings: the devices to show (8 at most).
- **Omlet**: doors open, lowest battery, connection, last reading, live events of Gladys Plus, **Refresh**.

Scene triggers (filtered by device, the door ones by part too): a coop door opens, closes (by its schedule, the Omlet app or the control panel, never by Gladys itself), reports a fault; a battery is low; the feed is low; a device goes offline, is back online.

Scene actions: run an Omlet action (open, close, stop, light or fan on / off, fan boost, calibrate, restart…; never the factory reset), change the door schedule (stored on the door), read the devices now.

Examples:

- When a coop door closes → notify "The hens are locked in".
- Every day at 21:00, if "Door closed" is still at open → alert and run "Close the door".
- On 1 November → closing at 17:30; on 1 April → 21:00.

## Requirements

- Gladys Assistant **5.3.0** or later (older instances cannot install it).
- Omlet devices set up in the Omlet app.
- An API key of the [Omlet developer console](https://smart.omlet.com/developers) (log in with the Omlet app account, API Keys → Generate Key).

## Installation

- **From the store**: Integrations → Omlet → Install.
- **From the repository URL**: Integrations → external integration → `https://github.com/William-De71/gladys-omlet`.
- **Developer mode**: run `npm start` with the variables given by Gladys (see Development).

## Configuration

| Field or button              | Default   | Meaning                                                 |
| ---------------------------- | --------- | ------------------------------------------------------- |
| API key                      | —         | Required, a secret: never shown again, never logged     |
| Reading interval             | 5 min     | 1, 2, 5, 10 or 15 minutes; one request for every device |
| Low battery threshold (%)    | 20        | The "battery low" trigger                               |
| Low feed threshold (%)       | 20        | The "feed low" trigger                                  |
| Language of the device texts | automatic | Feature names and door states                           |
| Gladys Plus webhooks         | —         | Optional: the URL to paste in Omlet → Manage Webhooks   |
| Test the connection          | —         | Checks the key, reads the devices now and lists them    |

## Usage

1. Paste the API key, then press **Test the connection** (Integrations → Omlet → Configuration).
2. **Discover**, then add the devices you want.
3. Add the **Chicken coop** and **Omlet** widgets to a dashboard.
4. Build scenes with the device features, the triggers and the actions.

## Development

```bash
npm install
npm test                       # node --test, never touches the network
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

Locally, the SDK reads `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` and `GLADYS_INTEGRATION_SELECTOR` (given by Gladys in developer mode), and the integration reads `TZ` (the door reports its times without a zone). `DEBUG=gladys-integration-sdk` shows the SDK logs.

The tests cover the API client (Bearer key, 401 / 429 / 5xx, unreachable API, action URLs limited to the Omlet API, spacing), the data model (door states, dates across DST, fan, feeder, odd values), the devices (the fields the Discovery screen requires, category / type pairs, units), the scene triggers, the widgets (`validateWidgetContent`), the manifest, the four languages, the release script, and the whole integration against the fake Gladys of the SDK and a fake API (commands, follow-up readings, triggers, webhook, refused key, slow-down, restart). `test/structure.test.js` freezes every key users store.

## Release process

![Release pipeline (illustration)](docs/assets/release-pipeline.svg)

Every merge on `main` runs the CI, then computes the version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag: `feat` → minor, `fix` / `perf` → patch, `!` or `BREAKING CHANGE` → major (a minor below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` alone publish nothing. The changelog section is generated, the tag pushed, the multi-architecture image built, then `main` receives the release commit, the GitHub Release is created and a last job checks the public image, the store validator and the topic.

- The pull request title becomes the squash commit, then the changelog line: write it in English, for the user (`pr-title.yml` checks it). Never edit `CHANGELOG.md` by hand.
- 1.0.0 is a decision: Actions → Release → Run workflow with `release-as: 1.0.0`. `dry-run` shows the version and the notes without publishing.
- **Protected branch**: rulesets require a pull request on `main` and lock the `v*` tags; only the maintainer and deploy keys get through. The release pushes with the deploy key of the `release` environment (secret `RELEASE_DEPLOY_KEY`, `main` only): a run from another branch never gets it. `build.yml` and `github-release.yml` do not start on a tag: the release calls them, or run them by hand (Actions → Run workflow, with `version` for the image) to finish a release.
- After the first release, make the `ghcr.io` package public (Package settings → Change visibility), or Gladys cannot pull it.

## Troubleshooting

See [docs/en.md](docs/en.md#troubleshooting). Report issues with the versions of Gladys and of the integration, your Omlet devices, the result of "Test the connection" and the logs of the integration. Never paste your API key.

## Contributing

Issues and pull requests are welcome. Run `npm run format:check && npm run lint && npm test` before opening a pull request, and keep every external id and stored key unchanged (see [CLAUDE.md](CLAUDE.md)).

## Security

See [SECURITY.md](SECURITY.md): report vulnerabilities privately. The API key is a `secret` field: never logged, never written to `/data`, sent only to `x107.omlet.co.uk` over HTTPS; an action URL advertised by a device is only followed on that host. The webhook payloads are not authenticated: they never change a state, they only bring a reading forward. Delete the key in the Omlet developer console to revoke the access at any time.

## Screenshots to come

The images above are illustrations, not screenshots. Real screenshots will go in `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (API key and "Test the connection"), `discovery.png`, `device.png` (the coop door), `scene.png`.

## License

[Apache License 2.0](LICENSE) — see also [NOTICE](NOTICE). Omlet is a trademark of Omlet Ltd. The API facts come from the official Omlet developer documentation; the fields it does not describe from [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant) (MIT), credited in NOTICE; no code was copied. Thanks to the Gladys documentation and SDK.
