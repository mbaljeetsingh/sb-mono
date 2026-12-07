import { Link } from '@tanstack/react-router';
import { FileText, LogIn, LogOut, Shield, UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { REPO_URL } from '@/components/app-footer';
import { GitHubIcon } from '@/components/brand-icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useSignOut } from '@/features/auth/use-sign-out';
import { cn } from '@/lib/utils';
import { useIsAuthenticated } from '@/stores/auth';

const ROW = 'h-10 w-full justify-start gap-3 px-3';

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="text-muted-foreground">{icon}</span>
      {children}
    </>
  );
}

/** The tab bar's overflow: legal pages, GitHub and account actions. */
export function MobileMoreSheet({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const isAuthenticated = useIsAuthenticated();
  const handleSignOut = useSignOut();
  const close = () => onOpenChange(false);

  return (
    <Sheet open={isOpen} onOpenChange={(open: boolean) => onOpenChange(open)}>
      <SheetContent side="bottom" className="md:hidden">
        <SheetHeader className="px-4 pt-4 pb-2">
          <SheetTitle>More</SheetTitle>
          <SheetDescription className="sr-only">
            Additional navigation options
          </SheetDescription>
        </SheetHeader>
        <nav className="flex flex-col px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            className={ROW}
            render={<Link to="/privacy" onClick={close} />}
          >
            <Row icon={<Shield />}>Privacy</Row>
          </Button>
          <Button
            variant="ghost"
            className={ROW}
            render={<Link to="/terms" onClick={close} />}
          >
            <Row icon={<FileText />}>Terms</Row>
          </Button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'ghost' }), ROW)}
            onClick={close}
          >
            <Row icon={<GitHubIcon className="size-4" />}>GitHub</Row>
          </a>
          <Separator className="my-2" />
          {isAuthenticated ? (
            <Button
              variant="ghost"
              className={`${ROW} text-destructive hover:bg-destructive/10 hover:text-destructive`}
              onClick={() => {
                close();
                void handleSignOut();
              }}
            >
              <LogOut />
              Sign out
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                className={ROW}
                render={<Link to="/auth/signin" onClick={close} />}
              >
                <Row icon={<LogIn />}>Sign in</Row>
              </Button>
              <Button
                variant="ghost"
                className={ROW}
                render={<Link to="/auth/signup" onClick={close} />}
              >
                <Row icon={<UserPlus />}>Create account</Row>
              </Button>
            </>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
