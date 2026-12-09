import { loadDeviceId } from '@sb/sync';
import { ulid } from 'ulid';

import { prefs } from './storage';

/** This install's id (sb:device-id). */
export const deviceId = loadDeviceId(prefs, ulid);
