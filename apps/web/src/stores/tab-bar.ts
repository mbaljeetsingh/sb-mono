import { create } from 'zustand';

// Whether MobileTabBar is tucked away by its hide-on-scroll. The tab bar is
// the only writer; screens with their own bottom-anchored chrome (the /new
// Start footer) read it to slide in step with the bar.
export const useTabBarStore = create<{
  isHidden: boolean;
  setHidden: (isHidden: boolean) => void;
}>()((set) => ({
  isHidden: false,
  setHidden: (isHidden) => set({ isHidden }),
}));
