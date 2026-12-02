import { useRef } from 'react';
import { useModalA11y } from '../hooks/useModalA11y';

/**
 * Asked when Back is pressed on the main board with nothing open. Staying is
 * the safe default: Escape and the first button both keep the user in the app.
 */
export default function ExitConfirmDialog({ onStay, onLeave, t = (key, fallback) => fallback }) {
  const dialogRef = useRef(null);
  useModalA11y(dialogRef, onStay);

  return (
    <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-confirm-title"
        aria-describedby="exit-confirm-body"
        className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 max-w-sm w-full"
      >
        <h3 id="exit-confirm-title" className="font-bold text-lg text-gray-800 dark:text-gray-100 mb-2">
          {t('exit.title', 'Leave the app?')}
        </h3>
        <p id="exit-confirm-body" className="text-gray-700 dark:text-gray-200 mb-4">
          {t('exit.body', 'Your data is saved on this device.')}
        </p>
        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={onStay}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg"
          >
            {t('exit.stay', 'Stay')}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            {t('exit.leave', 'Leave')}
          </button>
        </div>
      </div>
    </div>
  );
}
