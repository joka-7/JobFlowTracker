import { useState, useRef, useCallback } from 'react';
import { X, Eye, EyeOff, ExternalLink, CheckCircle, Trash2, Settings, Briefcase, Users, ClipboardList, Globe, FolderGit2, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import GithubIcon from './GithubIcon';
import { ModelPicker } from 'modeldispatcher-react-ui';
import 'modeldispatcher-react-ui/styles.css';
import {
  loadConfig,
  saveConfig,
  loadExternalChatFavorite,
  saveExternalChatFavorite,
} from 'modeldispatcher-browser-agent';
import { loadAIConfigFromStorage, isAIReady, PROVIDERS } from '../services/aiAssistant';
import { dispatcherFeatures } from '../modeldispatcher.config';
import { STORAGE_KEYS, APP_MODES, getEnabledModes } from '../storageKeys';
import { useModalA11y } from '../hooks/useModalA11y';
import DriveDataSection from './DriveDataSection';

const PROVIDER_ORDER = ['gemini', 'groq', 'ollama', 'anthropic', 'openai'];

const MODEL_PICKER_LOCALES = ['en', 'fr', 'he'];

/** Maps the app's i18n language to ModelPicker's Locale type, defaulting
 * to English for any language ModelPicker doesn't itself support. */
function toModelPickerLocale(language) {
  return MODEL_PICKER_LOCALES.includes(language) ? language : 'en';
}

const MODE_DEFS = [
  { id: APP_MODES.jobseeker, Icon: Briefcase, labelKey: 'recruiter.modeSelection.jobSeekerTitle', fallback: 'Job Search' },
  { id: APP_MODES.recruiter, Icon: Users, labelKey: 'recruiter.modeSelection.recruiterTitle', fallback: 'Recruiting' },
  { id: APP_MODES.tasks, Icon: ClipboardList, labelKey: 'tasks.modeSelection.title', fallback: 'Tasks' },
];

/** Shared by both settings variants below — app-specific, has nothing to
 * do with AI provider/key selection. */
function EnabledModesSection({ t, enabledModes, toggleEnabledMode }) {
  return (
    <div>
      <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1">
        {t('settings.modesTitle', 'Enabled Modes')}
      </label>
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
        {t('settings.modesNote', 'Only selected modes appear in the mode switcher.')}
      </p>
      <div className="flex gap-2 flex-wrap">
        {MODE_DEFS.map(({ id, Icon, labelKey, fallback }) => {
          const active = enabledModes.includes(id);
          const isLast = enabledModes.length === 1 && active;
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggleEnabledMode(id)}
              disabled={isLast}
              title={isLast ? t('settings.modesAtLeastOne', 'At least one mode must remain enabled') : undefined}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 text-sm font-medium transition-all ${
                active
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300'
                  : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:border-gray-300 dark:hover:border-gray-600'
              } ${isLast ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <Icon size={14} />
              {t(labelKey, fallback)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function useEnabledModes() {
  const savedEnabled = getEnabledModes();
  const [enabledModes, setEnabledModes] = useState(
    savedEnabled ?? [APP_MODES.jobseeker, APP_MODES.recruiter, APP_MODES.tasks]
  );
  const toggleEnabledMode = (modeId) => {
    if (enabledModes.length === 1 && enabledModes.includes(modeId)) return;
    setEnabledModes((prev) =>
      prev.includes(modeId) ? prev.filter((m) => m !== modeId) : [...prev, modeId]
    );
  };
  function persistAndMaybeSwitchMode(currentMode, onModeChange) {
    localStorage.setItem(STORAGE_KEYS.enabledModes, JSON.stringify(enabledModes));
    if (currentMode && !enabledModes.includes(currentMode) && onModeChange) {
      const nextMode = [APP_MODES.jobseeker, APP_MODES.recruiter, APP_MODES.tasks]
        .find((m) => enabledModes.includes(m));
      if (nextMode) {
        localStorage.setItem(STORAGE_KEYS.appMode, nextMode);
        onModeChange(nextMode);
      }
    }
  }
  return { enabledModes, toggleEnabledMode, persistAndMaybeSwitchMode };
}

/** The shared <ModelPicker>/<AskExternallyButton> settings screen — add
 * one or more providers with pooled keys, pick a favorite free AI app.
 * Live-saves on every change (ModelPicker's own convention), so there's
 * no separate "Save AI settings" step here; only Enabled Modes needs an
 * explicit Done. */
function NewApiKeySettings({ t, language, onClose, currentMode, onModeChange, onDeleteSyncedData }) {
  const [pickerConfig, setPickerConfig] = useState(loadConfig);
  const [favorite, setFavorite] = useState(loadExternalChatFavorite);
  const { enabledModes, toggleEnabledMode, persistAndMaybeSwitchMode } = useEnabledModes();

  const dialogRef = useRef(null);
  const handleClose = useCallback(() => onClose(), [onClose]);
  useModalA11y(dialogRef, handleClose);

  function handleConfigChange(next) {
    setPickerConfig(next);
    saveConfig(next);
    loadAIConfigFromStorage(); // re-sync aiAssistant's in-memory config + fire AI_CONFIG_UPDATED
  }

  function handleFavoriteChange(next) {
    setFavorite(next);
    saveExternalChatFavorite(next);
  }

  function handleDone() {
    persistAndMaybeSwitchMode(currentMode, onModeChange);
    onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="bg-gradient-to-r from-purple-600 to-indigo-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Settings size={20} /> {t('settings.title', 'Settings')}
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white"><X size={20} /></button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
          <div className="flex gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-900 dark:text-amber-100 text-sm">
            <span className="flex-shrink-0" aria-hidden>⚠️</span>
            <p>{t('settings.securityNotice', 'API keys are stored in this browser only. Anyone with access to this device, or a malicious extension, could read them. Job and chat data you send is transmitted to your chosen AI provider under your account.')}</p>
          </div>

          <ModelPicker
            config={pickerConfig}
            onConfigChange={handleConfigChange}
            externalChatFavorite={favorite}
            onExternalChatFavoriteChange={handleFavoriteChange}
            locale={toModelPickerLocale(language)}
          />

          <EnabledModesSection t={t} enabledModes={enabledModes} toggleEnabledMode={toggleEnabledMode} />

          <button
            onClick={handleDone}
            className="w-full py-2.5 rounded-lg font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors"
          >
            {t('settings.done', 'Done')}
          </button>

          <DriveDataSection t={t} onDeleteSyncedData={onDeleteSyncedData} />

          <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
            <h3 className="text-xs font-bold text-gray-700 dark:text-gray-200 text-center mb-1.5">
              {t('settings.linksHeading', 'Links')}
            </h3>
            <div className="flex items-center justify-center gap-1">
              <a href="https://github.com/joka-7" target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <GithubIcon size={16} />
                <span className="text-[9px] leading-none">GitHub</span>
              </a>
              <a href="https://jk-dev-7.vercel.app" target="_blank" rel="noreferrer" aria-label="jk.dev portfolio" title="jk.dev portfolio" className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <Globe size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.site', 'Site')}</span>
              </a>
              <a href="https://github.com/joka-7/JobFlowTracker" target="_blank" rel="noreferrer" aria-label={t('settings.links.repoLabel', 'View repository')} title={t('settings.links.repoLabel', 'View repository')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <FolderGit2 size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.code', 'Code')}</span>
              </a>
              <a href="/privacy.html" aria-label={t('settings.links.privacy', 'Privacy')} title={t('settings.links.privacy', 'Privacy')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <ShieldCheck size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.privacy', 'Privacy')}</span>
              </a>
              <a href="mailto:joka.dev.7@gmail.com" rel="noreferrer" aria-label={t('settings.links.emailLabel', 'Send feedback by email')} title={t('settings.links.emailLabel', 'Send feedback by email')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <Mail size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.email', 'Email')}</span>
              </a>
              <a href="https://github.com/joka-7/JobFlowTracker/issues/new" target="_blank" rel="noreferrer" aria-label={t('settings.links.issueLabel', 'Report an issue')} title={t('settings.links.issueLabel', 'Report an issue')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <MessageSquare size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.feedback', 'Feedback')}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The app's original hand-built AI settings — single provider/key/model.
 * Kept byte-for-byte in behavior as the fallback when
 * `dispatcherFeatures.ui` is off (see modeldispatcher.config.js). */
function LegacyApiKeySettings({ t, onClose, currentMode, onModeChange, onDeleteSyncedData }) {
  const saved = {
    provider: localStorage.getItem('aiProvider') || 'gemini',
    apiKey: localStorage.getItem('aiApiKey') || '',
    model: localStorage.getItem('aiModel') || '',
    ollamaUrl: localStorage.getItem('ollamaUrl') || 'http://localhost:11434',
  };

  const [provider, setProvider] = useState(saved.provider);
  const [apiKey, setApiKey] = useState(saved.apiKey);
  const [model, setModel] = useState(saved.model || PROVIDERS[saved.provider]?.defaultModel || '');
  const [ollamaUrl, setOllamaUrl] = useState(saved.ollamaUrl);
  const [visible, setVisible] = useState(false);
  const [done, setDone] = useState(false);

  const { enabledModes, toggleEnabledMode, persistAndMaybeSwitchMode } = useEnabledModes();

  const pInfo = PROVIDERS[provider];
  const isOllama = provider === 'ollama';
  const aiReady = isOllama || !!apiKey.trim();

  const dialogRef = useRef(null);
  const handleClose = useCallback(() => onClose(), [onClose]);
  useModalA11y(dialogRef, handleClose);

  const handleProviderChange = (p) => {
    setProvider(p);
    setApiKey(localStorage.getItem('aiApiKey') || '');
    setModel(PROVIDERS[p]?.defaultModel || '');
    setVisible(false);
  };

  const handleSave = () => {
    const key = apiKey.trim();
    const effectiveModel = model.trim() || pInfo.defaultModel;
    localStorage.setItem('aiProvider', provider);
    localStorage.setItem('aiApiKey', key);
    localStorage.setItem('aiModel', effectiveModel);
    if (isOllama) localStorage.setItem('ollamaUrl', ollamaUrl.trim());
    loadAIConfigFromStorage();

    persistAndMaybeSwitchMode(currentMode, onModeChange);

    setDone(true);
    setTimeout(() => { setDone(false); onClose(); }, 900);
  };

  const handleClear = () => {
    ['aiProvider', 'aiApiKey', 'aiModel', 'ollamaUrl'].forEach(k => localStorage.removeItem(k));
    window.location.reload();
  };

  const alreadySet = isAIReady();

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="bg-gradient-to-r from-purple-600 to-indigo-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Settings size={20} /> {t('settings.title', 'Settings')}
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white"><X size={20} /></button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
          <div className="flex gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-amber-900 dark:text-amber-100 text-sm">
            <span className="flex-shrink-0" aria-hidden>⚠️</span>
            <p>{t('settings.securityNotice', 'API keys are stored in this browser only. Anyone with access to this device, or a malicious extension, could read them. Job and chat data you send is transmitted to your chosen AI provider under your account.')}</p>
          </div>

          {alreadySet && (
            <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-green-800 dark:text-green-200 text-sm">
              <CheckCircle size={16} className="text-green-600 dark:text-green-400 flex-shrink-0" />
              {t('settings.keyActive', 'AI is active')} — {PROVIDERS[localStorage.getItem('aiProvider') || 'gemini']?.name}
            </div>
          )}

          {/* Provider selector */}
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2">
              {t('settings.providerLabel', 'AI Provider')}
            </label>
            <div className="grid grid-cols-1 gap-2">
              {PROVIDER_ORDER.map(id => {
                const p = PROVIDERS[id];
                return (
                  <button
                    key={id}
                    onClick={() => handleProviderChange(id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                      provider === id
                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20'
                        : 'border-gray-100 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800'
                    }`}
                  >
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 ${provider === id ? 'bg-purple-500' : 'bg-gray-200 dark:bg-gray-600'}`} />
                    <div className="flex-1 min-w-0">
                      <span className="font-medium text-sm text-gray-800 dark:text-gray-100">{p.name}</span>
                    </div>
                    {p.free && (
                      <span className="text-[10px] px-2 py-0.5 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 rounded-full font-bold flex-shrink-0">
                        FREE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Key / URL input */}
          {isOllama ? (
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1.5">
                {t('settings.ollamaUrl', 'Ollama URL')}
              </label>
              <input
                type="text"
                value={ollamaUrl}
                onChange={e => setOllamaUrl(e.target.value)}
                placeholder="http://localhost:11434"
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm font-mono"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t('settings.ollamaNote', 'Make sure Ollama is running locally with CORS enabled.')}</p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1.5">
                {t('settings.apiKeyLabel', 'API Key')}
              </label>
              <div className="relative">
                <input
                  type={visible ? 'text' : 'password'}
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder={pInfo?.placeholder || ''}
                  className="w-full p-3 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 font-mono text-sm"
                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                />
                <button onClick={() => setVisible(v => !v)} className="absolute right-3 top-3 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t('settings.keyNote', 'Stored only in this browser.')}</p>
            </div>
          )}

          {/* Model override */}
          <div>
            <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1.5">
              {t('settings.modelLabel', 'Model')} <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span>
            </label>
            <input
              type="text"
              value={model}
              onChange={e => setModel(e.target.value)}
              placeholder={pInfo?.defaultModel || ''}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm font-mono"
            />
          </div>

          {/* Get key link */}
          {pInfo?.infoUrl && (
            <a href={pInfo.infoUrl} target="_blank" rel="noreferrer"
              className="flex items-center gap-2 text-sm text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-200 font-medium">
              <ExternalLink size={14} /> {pInfo.infoText}
            </a>
          )}

          <EnabledModesSection t={t} enabledModes={enabledModes} toggleEnabledMode={toggleEnabledMode} />

          <div className="flex gap-3 pt-1">
            <button
              onClick={handleSave}
              className={`flex-1 py-2.5 rounded-lg font-bold text-white transition-colors ${
                done ? 'bg-green-500' : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              {done ? `✓ ${t('settings.saved', 'Saved!')}` : aiReady ? t('settings.save', 'Save & Enable AI') : t('settings.saveSettings', 'Save Settings')}
            </button>
            {alreadySet && (
              <button onClick={handleClear} className="px-4 py-2.5 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors" title={t('settings.clearKey', 'Remove')}>
                <Trash2 size={16} />
              </button>
            )}
          </div>

          <DriveDataSection t={t} onDeleteSyncedData={onDeleteSyncedData} />

          <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
            <h3 className="text-xs font-bold text-gray-700 dark:text-gray-200 text-center mb-1.5">
              {t('settings.linksHeading', 'Links')}
            </h3>
            <div className="flex items-center justify-center gap-1">
              <a href="https://github.com/joka-7" target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <GithubIcon size={16} />
                <span className="text-[9px] leading-none">GitHub</span>
              </a>
              <a href="https://jk-dev-7.vercel.app" target="_blank" rel="noreferrer" aria-label="jk.dev portfolio" title="jk.dev portfolio" className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <Globe size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.site', 'Site')}</span>
              </a>
              <a href="https://github.com/joka-7/JobFlowTracker" target="_blank" rel="noreferrer" aria-label={t('settings.links.repoLabel', 'View repository')} title={t('settings.links.repoLabel', 'View repository')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <FolderGit2 size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.code', 'Code')}</span>
              </a>
              <a href="/privacy.html" aria-label={t('settings.links.privacy', 'Privacy')} title={t('settings.links.privacy', 'Privacy')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <ShieldCheck size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.privacy', 'Privacy')}</span>
              </a>
              <a href="mailto:joka.dev.7@gmail.com" rel="noreferrer" aria-label={t('settings.links.emailLabel', 'Send feedback by email')} title={t('settings.links.emailLabel', 'Send feedback by email')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <Mail size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.email', 'Email')}</span>
              </a>
              <a href="https://github.com/joka-7/JobFlowTracker/issues/new" target="_blank" rel="noreferrer" aria-label={t('settings.links.issueLabel', 'Report an issue')} title={t('settings.links.issueLabel', 'Report an issue')} className="tap-fx text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 active:bg-gray-200 dark:active:bg-gray-600 active:scale-90 transition-all inline-flex flex-col items-center justify-center gap-0.5">
                <MessageSquare size={16} />
                <span className="text-[9px] leading-none">{t('settings.links.feedback', 'Feedback')}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function APIKeySettings(props) {
  return dispatcherFeatures.ui ? <NewApiKeySettings {...props} /> : <LegacyApiKeySettings {...props} />;
}
