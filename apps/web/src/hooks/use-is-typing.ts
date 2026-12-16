import { useEffect, useState } from 'react';
import {
  isTyping,
  type TypingState,
  typingState,
  type Viewport,
  withFocus,
  withViewport,
} from '@/lib/typing';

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

/** The window's size; the height is what the keyboard leaves of it. */
function viewport(): Viewport {
  const visual = window.visualViewport;
  return {
    width: window.innerWidth,
    // Scaled back, so pinching in doesn't read as a keyboard.
    height: visual
      ? Math.round(visual.height * visual.scale)
      : window.innerHeight,
  };
}

/**
 * True while someone is typing: a text field has focus and its keyboard
 * hasn't been closed under it (lib/typing). In the app the keyboard resizes
 * the WebView (Keyboard `resize: 'native'`), so anything fixed to the bottom
 * of the screen would ride up on top of it.
 */
export function useIsTyping(): boolean {
  const [isTypingNow, setTypingNow] = useState(
    () => typeof document !== 'undefined' && isTextField(document.activeElement)
  );
  useEffect(() => {
    let state = typingState(isTextField(document.activeElement), viewport());
    const update = (next: TypingState) => {
      state = next;
      setTypingNow(isTyping(next));
    };
    // focusout names where focus goes next, so moving from one field to
    // another never reads as a moment without one.
    const onFocusIn = (event: FocusEvent) =>
      update(withFocus(state, isTextField(event.target as Element | null)));
    const onFocusOut = (event: FocusEvent) =>
      update(
        withFocus(state, isTextField(event.relatedTarget as Element | null))
      );
    // Safari and Chrome shrink only the visual viewport for the keyboard; the
    // app's WebView shrinks the window.
    const onResize = () => update(withViewport(state, viewport()));
    const visual = window.visualViewport;
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.addEventListener('resize', onResize);
    visual?.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('resize', onResize);
      visual?.removeEventListener('resize', onResize);
    };
  }, []);
  return isTypingNow;
}
