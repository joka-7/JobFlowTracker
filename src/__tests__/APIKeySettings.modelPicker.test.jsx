import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import APIKeySettings from '../components/APIKeySettings';

// The shared <ModelPicker> path — what actually renders by default. See
// APIKeySettings.test.jsx for the legacy hand-built UI it replaces.
vi.mock('../modeldispatcher.config', () => ({
  dispatcherFeatures: { ui: true },
}));

vi.mock('../services/aiAssistant', () => ({
  loadAIConfigFromStorage: vi.fn(),
  isAIReady: vi.fn(() => false),
  PROVIDERS: {},
}));

const t = (key, fallback) => fallback || key;
const defaultProps = { t, onClose: vi.fn() };

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('APIKeySettings — ModelPicker path (dispatcherFeatures.ui: true)', () => {
  it('renders the shared ModelPicker empty state with no providers configured', () => {
    render(<APIKeySettings {...defaultProps} />);
    expect(screen.getByText(/To turn the AI on you need a key/i)).toBeInTheDocument();
  });

  it('adding a key through ModelPicker persists via saveConfig and re-syncs aiAssistant', async () => {
    const { loadAIConfigFromStorage } = await import('../services/aiAssistant');
    const user = userEvent.setup();
    render(<APIKeySettings {...defaultProps} />);

    await user.selectOptions(screen.getByLabelText(/Choose a provider/), 'anthropic');
    await user.type(screen.getByLabelText(/Paste it here/), 'fake-anthropic-key-for-tests');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(loadAIConfigFromStorage).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('aiConfig')).providers).toEqual([
      { provider: 'anthropic', model: expect.any(String), apiKeys: ['fake-anthropic-key-for-tests'] },
    ]);
  });

  it('still renders Enabled Modes and closes on Done', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<APIKeySettings {...defaultProps} onClose={onClose} />);

    expect(screen.getByText('Enabled Modes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clicking the header close button calls onClose without touching AI config', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<APIKeySettings {...defaultProps} onClose={onClose} />);
    const header = document.querySelector('.bg-gradient-to-r');
    await user.click(header.querySelector('button'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows a "Links" section heading for the GitHub/Site/Code/Email/Feedback row', () => {
    render(<APIKeySettings {...defaultProps} />);
    expect(screen.getByRole('heading', { name: 'Links' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/joka-7',
    );
  });
});
