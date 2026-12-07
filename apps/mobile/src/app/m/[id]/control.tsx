import { Redirect, useLocalSearchParams } from 'expo-router';

/** The old control route: the court lives on /m/[id] now. Keeps `?wt=` and
 *  `?score=1`, so a co-scorer link still hands over scoring. */
export default function ControlRedirect() {
  const { id, wt, score } = useLocalSearchParams<{
    id: string;
    wt?: string;
    score?: string;
  }>();
  return (
    <Redirect
      href={{
        pathname: '/m/[id]',
        params: { id, ...(wt && { wt }), ...(score && { score }) },
      }}
    />
  );
}
