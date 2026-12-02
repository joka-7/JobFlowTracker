import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useBackClose, consumeProgrammaticPop, isOverlayState } from '../hooks/useBackClose';

const settle = () => act(async () => {
  await new Promise((resolve) => { setTimeout(resolve, 20); });
});

const back = () => act(async () => {
  window.history.back();
  await new Promise((resolve) => { setTimeout(resolve, 20); });
});

describe('useBackClose', () => {
  it('closes the overlay on Back and leaves the entry behind it in place', async () => {
    const close = vi.fn();
    const before = window.history.length;
    const { rerender } = renderHook(({ open }) => useBackClose(open, close, 'a'), { initialProps: { open: false } });

    rerender({ open: true });
    const pushed = window.history.length - before;
    await back();

    expect([pushed, close.mock.calls.length]).toEqual([1, 1]);
  });

  it('removes its own history entry when closed another way, and reports that step as its own', async () => {
    const close = vi.fn();
    const { rerender } = renderHook(({ open }) => useBackClose(open, close, 'b'), { initialProps: { open: false } });
    rerender({ open: true });
    const marked = isOverlayState(window.history.state);

    rerender({ open: false });
    await settle();

    expect([marked, isOverlayState(window.history.state), close.mock.calls.length, consumeProgrammaticPop()])
      .toEqual([true, false, 0, true]);
  });

  it('hands its history entry to an overlay that opens in the same commit instead of closing it', async () => {
    const closeFirst = vi.fn();
    const closeSecond = vi.fn();
    const { rerender } = renderHook(
      ({ first, second }) => {
        useBackClose(first, closeFirst, 'first');
        useBackClose(second, closeSecond, 'second');
      },
      { initialProps: { first: true, second: false } },
    );
    const lengthWithFirst = window.history.length;

    rerender({ first: false, second: true });
    await settle();

    expect([
      window.history.length,
      isOverlayState(window.history.state),
      closeFirst.mock.calls.length,
      closeSecond.mock.calls.length,
      consumeProgrammaticPop(),
    ]).toEqual([lengthWithFirst, true, 0, 0, false]);

    await back();
    expect(closeSecond).toHaveBeenCalledTimes(1);
  });
});
