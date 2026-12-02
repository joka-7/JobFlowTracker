import { useEffect, useRef } from 'react';

const OVERLAY_MARK = 'jobflowOverlay';

// History entries this module removes itself. The back-gesture guard must not
// treat them as the user navigating back.
let programmaticPops = 0;

// An overlay that was just closed in code. Its history entry is only removed
// once the current commit has finished: if another overlay opens in the same
// commit (chat -> settings), it takes over the entry instead of pushing a
// second one, because a queued `history.back()` would otherwise land on the
// first overlay's entry and close the one that just opened.
let pendingClose = null;

/** True once for each history step the overlay hooks took on their own. */
export function consumeProgrammaticPop() {
  if (programmaticPops === 0) return false;
  programmaticPops -= 1;
  return true;
}

/** Whether a popstate event's state belongs to an overlay rather than a tab view. */
export function isOverlayState(state) {
  return Boolean(state?.[OVERLAY_MARK]);
}

function removeEntryAfterCommit() {
  const closing = { adopted: false };
  pendingClose = closing;
  queueMicrotask(() => {
    if (pendingClose === closing) pendingClose = null;
    if (closing.adopted) return;
    programmaticPops += 1;
    window.history.back();
  });
}

function openEntry(id) {
  const entry = { ...window.history.state, [OVERLAY_MARK]: id };
  if (pendingClose && !pendingClose.adopted) {
    pendingClose.adopted = true;
    window.history.replaceState(entry, '');
    return;
  }
  window.history.pushState(entry, '');
}

/**
 * Make the browser's (and Android's) Back button close an overlay instead of
 * leaving the app: opening pushes a history entry, Back pops it and closes,
 * and closing any other way removes the entry again.
 *
 * @param {boolean} isOpen
 * @param {() => void} close
 * @param {string} id unique per overlay, so one cannot pop another's entry
 */
export function useBackClose(isOpen, close, id) {
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });

  useEffect(() => {
    if (!isOpen) return undefined;
    openEntry(id);
    let poppedByUser = false;
    const onPop = () => {
      if (window.history.state?.[OVERLAY_MARK] === id) return;
      poppedByUser = true;
      window.removeEventListener('popstate', onPop);
      closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (poppedByUser || window.history.state?.[OVERLAY_MARK] !== id) return;
      removeEntryAfterCommit();
    };
  }, [isOpen, id]);
}
