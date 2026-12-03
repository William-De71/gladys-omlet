# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/). This file is generated at
each release from the Conventional Commits: do not edit it by hand.

## [0.1.0] - unreleased

### Added

- Omlet Smart Coop devices through the official Omlet API, with an API key generated in the Omlet developer console; every device read in one request every 1 to 15 minutes, a "Test the connection" button.
- One device per Omlet device: the automatic coop door (open, close, stop, open or closed, state, fault, light level), the Coop Light, the Smart Coop Fan (on or off, coop temperature and humidity), the Smart Feeder (open, close, feed level, fault) and the battery.
- Commands queued by the Omlet cloud and shown "on its way" until the device applies them at its next check-in, with extra readings 30 seconds, 2, 5 and 10 minutes later.
- Scene triggers: a door opened or closed by its schedule or the Omlet app, a door fault, a low battery, a low feed level, a device offline or back online.
- Scene actions: run a device action (open, close, light, fan boost, calibrate…), change the opening and closing schedule stored on the door, read the devices now.
- Dashboard widgets: the coop (door, last move, battery, schedule, details on tap, "Open" and "Close"), and the connection to the Omlet API.
- Optional instant updates through a Gladys Plus webhook pasted in the Omlet developer console.
- English, French, German and Spanish everywhere: settings, devices, widgets, scenes and documentation.

[0.1.0]: https://github.com/William-De71/gladys-omlet/releases/tag/v0.1.0
