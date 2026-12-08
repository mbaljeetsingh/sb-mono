import { AppleIcon, GoogleIcon } from '@/components/brand-icons';
import { Button } from '@/components/ui/button';
import { FieldSeparator } from '@/components/ui/field';

/**
 * Disabled until social sign-in ships. Google and Apple ship together: App
 * Store 4.8 requires Sign in with Apple wherever another social login is
 * offered.
 */
export function SocialSignIn() {
  return (
    <>
      <FieldSeparator className="my-2">Or continue with</FieldSeparator>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled
          title="Google sign-in coming soon"
        >
          <GoogleIcon className="size-4" />
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled
          title="Apple sign-in coming soon"
        >
          <AppleIcon className="size-4" />
          Apple
        </Button>
      </div>
    </>
  );
}
