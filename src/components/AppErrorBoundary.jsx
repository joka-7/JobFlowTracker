import React from 'react';
import { saveJsonFile } from '../utils/saveFile';
import { buildCrashBackup } from '../utils/crashBackup';

/**
 * Last-resort fallback for a render error. Deliberately has no dependency on
 * app state, i18n, or any component that could itself be the cause of the
 * crash — it reads localStorage directly so a backup is still possible even
 * if the in-memory React tree is broken.
 */
export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, exportFailed: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(`${this.props.mode ?? 'tasks'} mode crashed:`, error, info);
  }

  handleExport = async () => {
    const mode = this.props.mode ?? 'tasks';
    try {
      await saveJsonFile(`${mode}-backup-${Date.now()}.json`, buildCrashBackup(mode));
    } catch (e) {
      console.error('Crash-recovery export failed:', e);
      this.setState({ exportFailed: true });
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="fixed inset-0 bg-slate-50 dark:bg-slate-900 z-[100] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6 text-center">
          <p className="text-4xl mb-3">⚠️</p>
          <h1 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-2">Something went wrong</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
            The app hit an unexpected error. Your data is still in this browser's
            storage — export a backup before reloading, just in case.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={this.handleExport}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
            >
              Export my data (JSON backup)
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-2.5 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-xl transition-colors"
            >
              Reload app
            </button>
          </div>
          {this.state.exportFailed && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-4">
              Could not export automatically. Open your browser devtools console and copy localStorage manually.
            </p>
          )}
          {this.state.error?.message && (
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-4 break-words">{this.state.error.message}</p>
          )}
        </div>
      </div>
    );
  }
}
