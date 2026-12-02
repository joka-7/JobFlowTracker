import { useState } from 'react';
import { Trash2, Download, X } from 'lucide-react';

/**
 * Bulk Actions Bar
 * Appears when items are selected, shows bulk operations
 */
export default function BulkActionsBar({
  selectedCount,
  onBulkDelete,
  onBulkStatusUpdate,
  onBulkExport,
  onClearSelection,
  statusOptions = [],
  loading = false,
  t = (key, fallback) => fallback,
}) {
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  if (selectedCount === 0) return null;

  return (
    <div className="sticky bottom-4 left-4 right-4 bg-white dark:bg-gray-800 border-2 border-purple-500 rounded-lg shadow-lg p-4 z-40">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Selection count */}
        <div className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          {selectedCount} {t('bulkActions.selected', 'selected')}
        </div>

        {/* Bulk actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status update */}
          {statusOptions.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                className="px-3 py-2 text-sm font-medium bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
                disabled={loading}
              >
                📊 {t('bulkActions.changeStatus', 'Change Status')}
              </button>

              {showStatusMenu && (
                <div className="absolute bottom-full mb-2 start-0 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg p-2 min-w-[150px] z-50">
                  {statusOptions.map(status => (
                    <button
                      key={status.id}
                      onClick={() => {
                        onBulkStatusUpdate(status.id);
                        setShowStatusMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-sm"
                      disabled={loading}
                    >
                      {status.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Export */}
          <button
            onClick={() => onBulkExport?.()}
            className="px-3 py-2 text-sm font-medium bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors flex items-center gap-1"
            disabled={loading}
          >
            <Download size={16} /> {t('bulkActions.export', 'Export')}
          </button>

          {/* Delete */}
          <button
            onClick={() => setShowConfirmDelete(true)}
            className="px-3 py-2 text-sm font-medium bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors flex items-center gap-1"
            disabled={loading}
          >
            <Trash2 size={16} /> {t('bulkActions.delete', 'Delete')}
          </button>

          {/* Clear selection */}
          <button
            onClick={onClearSelection}
            className="px-3 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors flex items-center gap-1"
            disabled={loading}
          >
            <X size={16} /> {t('bulkActions.clear', 'Clear')}
          </button>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 max-w-sm">
            <h3 className="font-bold text-lg text-red-600 dark:text-red-400 mb-2">{t('bulkActions.deleteConfirmTitle', 'Delete')} {selectedCount} {t('bulkActions.items', 'items?')}</h3>
            <p className="text-gray-700 dark:text-gray-200 mb-4">{t('bulkActions.deleteConfirmBody', 'This action cannot be undone.')}</p>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowConfirmDelete(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                disabled={loading}
              >
                {t('bulkActions.cancel', 'Cancel')}
              </button>
              <button
                onClick={() => {
                  onBulkDelete();
                  setShowConfirmDelete(false);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg"
                disabled={loading}
              >
                {loading ? t('bulkActions.deleting', 'Deleting...') : t('bulkActions.delete', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
