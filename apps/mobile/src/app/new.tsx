import { Redirect } from 'expo-router';

/** /new is setup on / now; old links land there. */
export default function NewRoute() {
  return <Redirect href="/" />;
}
