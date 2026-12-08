import type { ReactNode } from 'react';
import { AppLogo } from '@/components/app-logo';

/** Title block for an auth form; the logo shows on phones, where the court
 *  panel is hidden. */
export function AuthHeading({
  title,
  description,
}: {
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <AppLogo size="lg" isEmphasized className="mb-8 self-start md:hidden" />
      <h1 className="text-3xl leading-tight font-bold tracking-tight">
        {title}
      </h1>
      <p className="text-[15px] leading-relaxed text-fg-muted">{description}</p>
    </div>
  );
}

/** Small print under a form: "Already have an account? Sign in". */
export function AuthFooter({ children }: { children: ReactNode }) {
  return (
    <p className="mt-6 text-center text-sm text-fg-muted [&_a]:font-semibold [&_a]:text-foreground [&_a]:underline-offset-4 [&_a:hover]:underline">
      {children}
    </p>
  );
}
