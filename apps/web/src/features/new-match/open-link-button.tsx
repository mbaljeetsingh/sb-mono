import { useNavigate } from '@tanstack/react-router';
import { Link2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { isNative, pastedRoute } from '@/lib/native';

const FORM_ID = 'open-link-form';

/**
 * Setup's way in for a link that opened in the browser instead of the app
 * (a WhatsApp in-app browser, a phone that sends the site to Safari): paste
 * the scorer, watch or club link and the app goes there, so the match is
 * scored here, with the screen kept on. The app only: on the web the link
 * already opened where you are.
 */
export function OpenLinkButton() {
  const [isOpen, setOpen] = useState(false);
  if (!isNative) return null;
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="icon-lg"
        aria-label="Open a link"
        title="Open a link"
        className="size-11"
        onClick={() => setOpen(true)}
      >
        <Link2 />
      </Button>
      <OpenLinkDialog open={isOpen} onOpenChange={setOpen} />
    </>
  );
}

function OpenLinkDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [isInvalid, setInvalid] = useState(false);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setText('');
      setInvalid(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const route = pastedRoute(text);
    if (!route) {
      setInvalid(true);
      return;
    }
    close(false);
    void navigate({ href: route });
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={close}
      title="Open a link"
      description="Paste a scorer, watch or club link someone sent you."
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={!text.trim()}>
            Open
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit}>
        <Field data-invalid={isInvalid || undefined}>
          <FieldLabel htmlFor="open-link">Link</FieldLabel>
          <Input
            id="open-link"
            value={text}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://usescoreboard.app/m/…"
            aria-invalid={isInvalid || undefined}
            onChange={(event) => {
              setText(event.target.value);
              setInvalid(false);
            }}
          />
          {isInvalid && (
            <FieldError>That isn't a Scoreboard match or club link.</FieldError>
          )}
        </Field>
      </form>
    </ResponsiveDialog>
  );
}
