import { useEffect, useEffectEvent } from 'react';

// Keyboard scoring for the desktop console: one handler per key, read fresh
// on every press. Ignores held keys, any modifier (Cmd+C must not open
// correction), typing in a field and keys pressed inside a dialog or menu.

const IGNORE =
  'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="menu"]';

export function useScoringKeys(
  isEnabled: boolean,
  keys: Record<string, () => void>
) {
  const actionFor = useEffectEvent((key: string) => keys[key]);
  useEffect(() => {
    if (!isEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey)
        return;
      if (event.target instanceof Element && event.target.closest(IGNORE))
        return;
      const action = actionFor(event.key.toLowerCase());
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEnabled]);
}
