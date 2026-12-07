// The app's entry. Polyfills load before anything else, Expo Router's route
// modules included: ulid (event and device ids) needs crypto.getRandomValues
// the moment @sb/sync creates an event log.
import './src/polyfills';
import 'expo-router/entry';
