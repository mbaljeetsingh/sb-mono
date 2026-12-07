import type { ComponentProps, ReactNode } from 'react';
import type { FieldError as FormError } from 'react-hook-form';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Label, a 44 px input, an optional hint and its validation message. */
export function FormField({
  id,
  label,
  error,
  labelAside,
  description,
  className,
  ...inputProps
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: FormError;
  /** Rendered at the end of the label row, like "Forgot your password?". */
  labelAside?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex items-center">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {labelAside}
      </div>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        className={cn('h-11 px-3.5 text-[15px]', className)}
        {...inputProps}
      />
      {description && !error && (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={[error]} />
    </Field>
  );
}
