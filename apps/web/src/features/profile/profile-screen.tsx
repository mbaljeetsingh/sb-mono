import { isNative } from '@/lib/native';
import { useAuthStore } from '@/stores/auth';
import { ChangeEmailCard } from './change-email-card';
import { ChangePasswordCard } from './change-password-card';
import { DeleteAccountCard } from './delete-account-card';
import { LegalLinks } from './legal-links';
import { ObsLinksSection } from './obs-links-section';
import { ProfileCard } from './profile-card';
import { SignedOutProfile } from './signed-out-profile';

/**
 * /profile: who you are on the left (photo, name, Sign out), and the
 * account's settings beside it from lg up; one column on phones. The app
 * opens it signed out too, and lists the legal pages it has no footer for.
 */
export function ProfileScreen() {
  const profile = useAuthStore((state) => state.profile);
  const isSignedIn = useAuthStore((state) => state.user !== null);
  if (isNative && !isSignedIn) return <SignedOutProfile />;
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-10 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-12">
      <aside className="lg:sticky lg:top-[calc(4.5rem+env(safe-area-inset-top))]">
        {/* Keyed by id so the form starts from the loaded profile, not the
            empty one it had before the profile row arrived. */}
        {profile && <ProfileCard key={profile.id} profile={profile} />}
      </aside>
      <div className="flex min-w-0 flex-col gap-10">
        <ObsLinksSection />
        {isNative && <LegalLinks />}
        <ChangeEmailCard />
        <ChangePasswordCard />
        <DeleteAccountCard />
      </div>
    </div>
  );
}
