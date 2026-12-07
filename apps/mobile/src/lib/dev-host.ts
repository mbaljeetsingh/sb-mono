/**
 * A local Supabase URL as the device must spell it.
 *
 * The Android emulator is its own machine: 127.0.0.1 there is the emulator,
 * and the host's loopback is 10.0.2.2. The iOS simulator shares the Mac's
 * network stack, so loopback works as written. Anything not on loopback (a
 * LAN IP for a physical phone, a hosted project) passes through untouched.
 */
export const deviceSupabaseUrl = (url: string, os: string): string => {
  if (os !== 'android') return url;
  return url.replace(
    /^(https?:\/\/)(127\.0\.0\.1|localhost)(?=[:/]|$)/,
    '$110.0.2.2'
  );
};
