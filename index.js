// -----------------------------------------------------------------------------
// Entry point of the Omlet external integration.
//
// Omlet Smart Coop devices (automatic coop door with its light, coop fan,
// feeder), through the official Omlet Smart Coop API and an API key the user
// generates in the Omlet developer console:
//   - devices: one per Omlet device (door open / close / stop, door state and
//     fault, light level, coop light, feeder and feed level, fan, coop
//     temperature and humidity, battery), offered on the Discovery screen
//     (see src/device.js);
//   - scene triggers: door opened / closed by its schedule or the app, door
//     fault, battery low, feed low, device offline / back online;
//   - scene actions: run a device action, change the door schedule, read now;
//   - dashboard widgets: the coop (with "Open" / "Close"), the connection;
//   - optional instant updates through a Gladys Plus webhook.
//
// This file only wires the SDK client: the handlers are in src/app.js.
//
// Environment variables provided by the Gladys supervisor:
//   GLADYS_HOST_API_URL / GLADYS_INTEGRATION_TOKEN / GLADYS_INTEGRATION_SELECTOR
//   TZ (the timezone of Gladys: the times the door reports without a zone)
// The SDK reads the first three: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';
import { createOmletApi } from './src/omlet-api.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const gladys = new GladysIntegration();
createApp(gladys, { api: createOmletApi({ userAgent: `gladys-omlet/${version}` }) });

// --- Startup -----------------------------------------------------------------------
logger.info(`Starting the Omlet integration ${version}...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
