import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSignOut } from '@/features/auth/use-sign-out';
import { useAuthStore } from '@/stores/auth';
import { ChangePasswordCard } from './change-password-card';
import { DeleteAccountCard } from './delete-account-card';
import { ObsUrlsCard } from './obs-urls-card';
import { ProfileCard } from './profile-card';

export function ProfileScreen() {
  const email = useAuthStore((state) => state.user?.email);
  const profile = useAuthStore((state) => state.profile);
  const role = useAuthStore((state) => state.role);
  const signOut = useSignOut();

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {profile?.display_name || email}
          </h1>
          <p className="text-sm text-muted-foreground capitalize">
            {role ? `${role} account` : 'Account'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut />
          Sign out
        </Button>
      </header>
      {/* Keyed by id so the form starts from the loaded profile, not the
          empty one it had before the profile row arrived. */}
      {profile && <ProfileCard key={profile.id} profile={profile} />}
      <ObsUrlsCard />
      <ChangePasswordCard />
      <DeleteAccountCard />
    </div>
  );
}
