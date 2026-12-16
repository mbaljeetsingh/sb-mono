/**
 * Whether someone is typing, for chrome that gets out of the keyboard's way.
 * Focus says when typing starts. Only the viewport says when the keyboard has
 * gone with the field still focused (Android's back key, the keyboard's own
 * hide key): no focus event reports that. A device with no on-screen keyboard
 * never shrinks the viewport, so there focus alone decides.
 */

// A keyboard takes more of the screen's height than this; a browser toolbar
// sliding away takes less.
const KEYBOARD_MIN_HEIGHT = 120;

export interface Viewport {
  width: number;
  height: number;
}

export interface TypingState extends Viewport {
  isFocused: boolean;
  /** The keyboard has been up for the focused field. */
  hasKeyboardShown: boolean;
  /** It closed again and the field kept focus. */
  isKeyboardDismissed: boolean;
  /** The tallest the viewport has been at this width: with no keyboard. */
  fullHeight: number;
}

const isKeyboardUp = (fullHeight: number, height: number) =>
  fullHeight - height > KEYBOARD_MIN_HEIGHT;

export function typingState(
  isFocused: boolean,
  viewport: Viewport
): TypingState {
  return {
    ...viewport,
    isFocused,
    hasKeyboardShown: false,
    isKeyboardDismissed: false,
    fullHeight: viewport.height,
  };
}

export const isTyping = (state: TypingState): boolean =>
  state.isFocused && !state.isKeyboardDismissed;

/** Focus moved: to a text field, or away from one. */
export function withFocus(state: TypingState, isFocused: boolean): TypingState {
  return {
    ...state,
    isFocused,
    // Moving between fields keeps the keyboard that is already up.
    hasKeyboardShown: isFocused && isKeyboardUp(state.fullHeight, state.height),
    isKeyboardDismissed: false,
  };
}

/** The viewport changed size: a keyboard, a browser toolbar or a turn. */
export function withViewport(
  state: TypingState,
  { width, height }: Viewport
): TypingState {
  if (width !== state.width) {
    // Turned: the full height this way round isn't known while a keyboard
    // may be up, so its closing can't be told until the next field.
    return {
      ...state,
      width,
      height,
      fullHeight: height,
      hasKeyboardShown: false,
    };
  }
  const fullHeight = Math.max(state.fullHeight, height);
  const next = { ...state, height, fullHeight };
  if (!state.isFocused) return next;
  if (isKeyboardUp(fullHeight, height)) {
    return { ...next, hasKeyboardShown: true, isKeyboardDismissed: false };
  }
  return { ...next, isKeyboardDismissed: state.hasKeyboardShown };
}
