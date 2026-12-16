import { useEffect, useState } from 'react';

const TEXT_INPUT_TYPES = new Set([
  'text',
  'email',
  'password',
  'search',
  'tel',
  'url',
  'number',
]);

/** Whether an element takes typing, so a phone shows its keyboard for it. */
export function isTextField(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable) return true;
  if (element instanceof HTMLTextAreaElement) return true;
  return (
    element instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(element.type)
  );
}

/**
 * True while a text field has focus. In the app the keyboard resizes the
 * WebView (Keyboard `resize: 'native'`), so anything fixed to the bottom of
 * the screen would ride up on top of it.
 */
export function useIsTyping(): boolean {
  const [isTyping, setIsTyping] = useState(
    () => typeof document !== 'undefined' && isTextField(document.activeElement)
  );
  useEffect(() => {
    // focusout names where focus goes next, so moving from one field to
    // another never reads as a moment without one.
    const onFocusIn = (event: FocusEvent) =>
      setIsTyping(isTextField(event.target as Element | null));
    const onFocusOut = (event: FocusEvent) =>
      setIsTyping(isTextField(event.relatedTarget as Element | null));
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return isTyping;
}
