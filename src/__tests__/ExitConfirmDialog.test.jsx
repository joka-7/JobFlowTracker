import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ExitConfirmDialog from '../components/ExitConfirmDialog';

describe('ExitConfirmDialog', () => {
  it.each([
    ['Stay', 'onStay'],
    ['Leave', 'onLeave'],
  ])('calls only %s handler when its button is pressed', (label, handlerName) => {
    const handlers = { onStay: vi.fn(), onLeave: vi.fn() };
    render(<ExitConfirmDialog {...handlers} />);

    fireEvent.click(screen.getByRole('button', { name: label }));

    const called = Object.entries(handlers).filter(([, fn]) => fn.mock.calls.length > 0).map(([name]) => name);
    expect(called).toEqual([handlerName]);
  });

  it('keeps the user in the app on Escape', () => {
    const onStay = vi.fn();
    const onLeave = vi.fn();
    render(<ExitConfirmDialog onStay={onStay} onLeave={onLeave} />);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect([onStay.mock.calls.length, onLeave.mock.calls.length]).toEqual([1, 0]);
  });

  it('is announced as an alert dialog named by its title', () => {
    render(<ExitConfirmDialog onStay={vi.fn()} onLeave={vi.fn()} />);

    expect(screen.getByRole('alertdialog', { name: 'Leave the app?' })).toBeTruthy();
  });
});
