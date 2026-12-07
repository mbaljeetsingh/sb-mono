import { ulid } from 'ulid';

import { loadDeviceId } from './device-id';
import { prefs } from './storage';

/** This install's id (sb:device-id). */
export const deviceId = loadDeviceId(prefs, ulid);
