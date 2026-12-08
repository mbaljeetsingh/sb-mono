import * as Haptics from 'expo-haptics';

// The scorer feels each write without looking: a light tap per point, a
// firmer one for undo and corrections, a selection tick when the serve moves.
// Haptics can fail on devices without an engine; that's never worth a toast.

const ignore = () => undefined;

export const haptics = {
  point: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);
  },
  undo: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore);
  },
  select: () => {
    Haptics.selectionAsync().catch(ignore);
  },
};
