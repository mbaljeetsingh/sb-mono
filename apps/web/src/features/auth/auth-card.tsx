import type { ReactNode } from 'react';
import { AppLogo } from '@/components/app-logo';

/** Title block for an auth form; the logo shows on phones, where the carousel is hidden. */
export function AuthHeading({
  title,
  description,
}: {
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <AppLogo
        size="xl"
        isEmphasized
        className="mb-8 justify-center md:hidden"
      />
      <h1 className="text-2xl leading-none font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/** Small print under a form: "Already have an account? Sign in". */
export function AuthFooter({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 text-center text-sm [&_a]:underline [&_a]:underline-offset-4">
      {children}
    </p>
  );
}
