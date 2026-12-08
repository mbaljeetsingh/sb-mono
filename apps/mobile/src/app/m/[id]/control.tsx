import { Redirect, useLocalSearchParams } from 'expo-router';

/** The old control route: the court lives on /m/[id] now. Keeps `?wt=`
 *  (the scorer key), so a hand-over link still hands over scoring. */
export default function ControlRedirect() {
  const { id, wt } = useLocalSearchParams<{ id: string; wt?: string }>();
  return (
    <Redirect
      href={{ pathname: '/m/[id]', params: { id, ...(wt && { wt }) } }}
    />
  );
}
