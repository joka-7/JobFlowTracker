import { useCallback, useEffect, useRef } from 'react';
import { consumeProgrammaticPop, isOverlayState } from './useBackClose';

/**
 * Prevents a PWA back-gesture (or a final "back" press) from exiting the app:
 * seeds a null "sentinel" history entry beneath the current one, and when a
 * popstate reaches it, re-arms a fresh entry and calls `onExit` instead of
 * letting the browser navigate away from the app entirely. Any other popstate
 * (normal in-app back/forward) is forwarded to `onNavigate(tab, itemId)`.
 *
 * Overlay entries pushed by `useBackClose` are not navigation, so they are
 * skipped here. The latest callbacks are read through a ref, so `onExit` can
 * look at current state without the listener being re-registered.
 *
 * Returns `releaseGuard()`: it detaches the listener so the next Back is the
 * browser's own. The app calls it when the user confirms they want to leave.
 */
export function useBackGestureGuard({ activeTab, selectedId, onNavigate, onExit, defaultTab = 'board' }) {
  const latest = useRef({ onNavigate, onExit, defaultTab });
  useEffect(() => { latest.current = { onNavigate, onExit, defaultTab }; });
  const detachRef = useRef(null);

  useEffect(() => {
    window.history.replaceState(null, '');
    window.history.pushState({ tab: activeTab, selectedId }, '');

    const onPop = (e) => {
      if (consumeProgrammaticPop() || isOverlayState(e.state)) return;
      const { onNavigate: navigate, onExit: exit, defaultTab: fallbackTab } = latest.current;
      const s = e.state;
      if (!s) {
        window.history.pushState({ tab: fallbackTab, selectedId: null }, '');
        exit();
        return;
      }
      navigate(s.tab || fallbackTab, s.selectedId || null);
    };
    window.addEventListener('popstate', onPop);
    const detach = () => window.removeEventListener('popstate', onPop);
    detachRef.current = detach;
    return detach;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return useCallback(() => detachRef.current?.(), []);
}
