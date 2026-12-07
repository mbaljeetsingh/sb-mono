import type { ComponentProps, ReactNode } from 'react';
import type { FieldError as FormError } from 'react-hook-form';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

/** Label, input and its validation message. */
export function FormField({
  id,
  label,
  error,
  labelAside,
  ...inputProps
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: FormError;
  /** Rendered at the end of the label row, like "Forgot your password?". */
  labelAside?: ReactNode;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex items-center">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {labelAside}
      </div>
      <Input id={id} aria-invalid={error ? true : undefined} {...inputProps} />
      <FieldError errors={[error]} />
    </Field>
  );
}
