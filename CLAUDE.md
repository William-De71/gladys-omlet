# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** for Omlet Smart Coop devices (the
automatic chicken coop door and its Coop Light, the Smart Coop Fan, the Smart
Feeder): a Node.js service (Node 22+, ESM, no build step) that runs in its own
sandboxed Docker container and talks to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js),
its only runtime dependency. The devices come from the official **Omlet Smart
Coop API** (https://smart.omlet.com/developers/api, OpenAPI at
https://smart.omlet.com/developers/api-yaml), with an API key the user
generates in the Omlet developer console (Bearer). Transport: cloud.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
DEBUG=gladys-integration-sdk npm test     # with the SDK debug logs
npm run coverage                          # tests with the coverage of node --test
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npx github:GladysAssistant/integration-store . --skip-image-check   # store checks
scripts/build-cover.sh                    # cover.jpg from docs/assets/cover.svg
docs/illustrations/render.sh              # docs/assets/widgets.<lang>.png
node .github/scripts/release.mjs next     # the version the next release would get
```

## Architecture

```
index.js                SDK wiring only (new GladysIntegration + createApp)
src/app.js              every handler, registered before connect(); the clock
                        (tick), the readings and their follow-ups after a
                        command, the pending commands ("on its way"), the
                        errors (refused key, 429), the Gladys Plus webhook
                        (an event only brings a reading forward), the status
src/omlet-api.js        the HTTP client: Bearer key, one request every 2 s at
                        most, action URLs followed on the Omlet API host only,
                        error classes; never logs the key
src/omlet.js            the Omlet data model: raw device -> parsed device
                        (door, feeder, light, fan, battery, schedule, actions),
                        door states -> cover / opening sensor, dates without
                        zone read in the timezone of Gladys, HH:MM times
src/device.js           one Gladys device per Omlet device, its features and states
src/events.js           scene trigger detection (transitions) and action keys
src/widgets.js          coop and status dashboard widgets
src/state.js            /data/state.json: trigger snapshots
src/config.js           configuration (API key, interval, thresholds, language)
src/i18n.js             runtime texts, en / fr / de / es
gladys-assistant-integration.json   manifest
docs/{en,fr,de,es}.md   user documentation, re-hosted by the store
docs/illustrations/     generated widget images (render.sh, gen.mjs, render.js)
.github/scripts/release.mjs         version, changelog, bump (tested in test/)
```

## Rules

- **External ids are forever**, and so is every key users store: the device
  external id `ext:<selector>:device:<serial>` (`deviceSerial`, else
  `deviceId`; URI-encoded, never the name), the feature keys (`door`,
  `door_closed`, `door_state`, `door_fault`, `light_level`, `light`,
  `feeder`, `feeder_closed`, `feed_level`, `feeder_fault`, `fan`,
  `temperature`, `humidity`, `battery`), feature `category` / `type` / `unit`
  / `min` / `max` / `step`, the keys of `config_schema`, `actions`, the select
  values, the widgets and their settings, the widget button actions
  (`open_all`, `close_all`, `refresh`), the webhook key (`events`), the scene
  triggers (fields, variables) and scene actions (fields, options, outputs).
  `test/structure.test.js` compares them to
  `test/fixtures/discovery.baseline.json`: never update the baseline to make a
  test pass without a documented migration.
- **Category / type pairs** come from the SDK constants and the core:
  `shutter` / `state` (1 open, 0 stop, -1 close, COVER_STATE of the core),
  `opening-sensor` / `binary` (1 closed, 0 open), `text` / `text` (published
  as `{ text }`, never a string `state`), `light-sensor` / `integer` WITHOUT
  unit (the core only accepts lux, the Omlet light level is 0-100),
  `light` / `binary`, `level-sensor` / `liquid-level-percent`, `switch` /
  `binary`, `temperature-sensor` and `humidity-sensor` / `decimal`,
  `battery` / `integer`.
- **`should_poll` stays false**: one `GET /device` reads every device on the
  integration's own clock (1 to 15 minutes). Never add a request per device.
- **Commands are queued by the Omlet cloud** and applied at the next check-in
  of the device (2 to 10 minutes, in the morning during the overnight sleep):
  an action is sent through the `url` the device advertises (only on
  `x107.omlet.co.uk`), shown "on its way" for 15 minutes at most, and
  followed by readings 30 s, 2, 5 and 10 minutes later. `onSetValue` waits
  4 s at most for the API (5 s ack). Only the actions of `SAFE_ACTIONS` are
  offered to scenes: never `factory_reset` nor `setup_wifi`.
- **Webhook ("trigger, not data")**: the Gladys Plus relay is not
  authenticated; an event never changes a state nor fires a trigger by
  itself, it only brings a reading forward (15 s apart at least).
- **The API key** is a `secret`: never logged, never in /data, never in a
  scene variable nor an error message.
- **Scene events**: one per transition between two readings of a device the
  user added (baseline at the first reading, kept in /data across restarts;
  the last FINAL door state, so open -> closing -> closed fires once); never
  as the consequence of a command of the integration (20 minutes).
- **Gladys does not pass DEBUG / LOG_LEVEL to the container**: never tell a
  store user to set them; "Test the connection" is the diagnostic button.
- **The container rootfs is read-only.** Write only under `/data`.
- **Four languages.** Every user-facing text (manifest, runtime messages in
  `src/i18n.js`, `docs/*.md`, README) exists in English, French, German and
  Spanish. `test/i18n.test.js` checks it.
- **Widget images.** After any change to the content of a widget, run
  `docs/illustrations/render.sh` again and look at the four PNG files.
- **No copied code.** The protocol facts come from the official Omlet
  documentation and the Home Assistant integration s31teg/Omlet-Home-Assitant
  (MIT), credited in NOTICE; no code is copied from them.
- **Versions belong to the Release workflow**: never edit `version` in
  `package.json`, the lockfile or the manifest, nor the `docker_image` tag.
  The version stays below 1.0.0 until the maintainer runs the Release workflow
  with `release-as: 1.0.0`.
- **Changelog.** Never edit CHANGELOG.md by hand, it is generated at the
  release. Write the PR title as the line the user will read.
- **Commits and PR titles** follow Conventional Commits, in English: `feat` ->
  minor, `fix` / `perf` -> patch, `!` or `BREAKING CHANGE:` -> major (minor
  below 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build`
  release nothing.
- **Manifest.** Texts are objects `{ "en", "fr", "de", "es" }`; the catalog
  `description` holds 10 to 100 characters per language; the file stays under
  100 KB. `>=5.3.0` for `keywords`; no `countries` (Omlet sells in Europe and
  North America); one webhook (`events`, fire_and_forget), no other
  permission. Transport: `["cloud"]`.
- **CI smoke test.** `ci.yml` counts the features of a coop door with its
  light (7), a fan (4) and a feeder (5) in the Docker image: update it with
  the features.
- **Forum drafts** (`.github/forum-*.md`) are never committed.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network.
