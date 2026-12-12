/** The app's App Store id (Smart App Banner, listing URL). */
export const APP_STORE_ID = '6820560329';

/** The app's store listings (bundle id com.beejaysoft.scoreboard). */
export const STORE_URLS = {
  ios: `https://apps.apple.com/app/id${APP_STORE_ID}`,
  android:
    'https://play.google.com/store/apps/details?id=com.beejaysoft.scoreboard',
} as const;
