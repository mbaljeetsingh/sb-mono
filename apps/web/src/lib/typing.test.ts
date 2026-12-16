import { describe, expect, it } from 'vite-plus/test';
import { isTyping, typingState, withFocus, withViewport } from './typing';

const PHONE = { width: 390, height: 800 };
const KEYBOARD_UP = { width: 390, height: 480 };

describe('typing', () => {
  it('starts with focus on a text field and ends when focus leaves', () => {
    const idle = typingState(false, PHONE);
    expect(isTyping(idle)).toBe(false);
    const focused = withFocus(idle, true);
    expect(isTyping(focused)).toBe(true);
    expect(isTyping(withFocus(focused, false))).toBe(false);
  });

  it('ends when the keyboard closes with the field still focused', () => {
    const up = withViewport(
      withFocus(typingState(false, PHONE), true),
      KEYBOARD_UP
    );
    expect(isTyping(up)).toBe(true);
    const closed = withViewport(up, PHONE);
    expect(closed.isFocused).toBe(true);
    expect(isTyping(closed)).toBe(false);
  });

  it('starts again when the focused field is tapped and the keyboard returns', () => {
    let state = withFocus(typingState(false, PHONE), true);
    state = withViewport(state, KEYBOARD_UP);
    state = withViewport(state, PHONE);
    expect(isTyping(withViewport(state, KEYBOARD_UP))).toBe(true);
  });

  it('keeps the keyboard when focus moves to another field', () => {
    let state = withFocus(typingState(false, PHONE), true);
    state = withViewport(state, KEYBOARD_UP);
    state = withFocus(state, true);
    expect(isTyping(state)).toBe(true);
    expect(isTyping(withViewport(state, PHONE))).toBe(false);
  });

  it('follows focus alone where no keyboard takes screen space', () => {
    // A hardware keyboard: the viewport never shrinks.
    let state = withFocus(typingState(false, PHONE), true);
    state = withViewport(state, { width: 390, height: 800 });
    expect(isTyping(state)).toBe(true);
  });

  it("doesn't read a browser toolbar sliding away as a keyboard", () => {
    let state = withFocus(typingState(false, PHONE), true);
    state = withViewport(state, { width: 390, height: 744 });
    state = withViewport(state, PHONE);
    expect(isTyping(state)).toBe(true);
  });

  it('stays out of the way when the phone is turned while typing', () => {
    let state = withFocus(typingState(false, PHONE), true);
    state = withViewport(state, KEYBOARD_UP);
    state = withViewport(state, { width: 800, height: 150 });
    expect(isTyping(state)).toBe(true);
    // The next field's keyboard is tracked again.
    state = withViewport(state, { width: 800, height: 390 });
    state = withFocus(withFocus(state, false), true);
    state = withViewport(state, { width: 800, height: 150 });
    expect(isTyping(withViewport(state, { width: 800, height: 390 }))).toBe(
      false
    );
  });

  it('ignores viewport changes while nothing is focused', () => {
    const state = withViewport(typingState(false, PHONE), KEYBOARD_UP);
    expect(isTyping(state)).toBe(false);
    expect(isTyping(withViewport(state, PHONE))).toBe(false);
  });
});
