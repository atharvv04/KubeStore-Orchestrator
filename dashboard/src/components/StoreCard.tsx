import { useState } from 'react';
import type { Store } from '../api/stores';
import { StatusBadge } from './StatusBadge';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { useRetryStore } from '../hooks/useStores';

interface StoreCardProps {
  store: Store;
}

export function StoreCard({ store }: StoreCardProps) {
  const [showDelete, setShowDelete] = useState(false);
  const [showError, setShowError] = useState(false);
  const retryMutation = useRetryStore();

  const createdAt = new Date(store.createdAt).toLocaleString();

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{store.name}</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {store.engine === 'woocommerce' ? 'WooCommerce' : 'MedusaJS'} &middot;{' '}
              <span className="font-mono">{store.namespace}</span>
            </p>
          </div>
          <StatusBadge status={store.status} />
        </div>

        {/* URLs */}
        {store.status === 'ready' && store.storeUrl && (
          <div className="mb-3 space-y-1">
            <div className="flex items-center text-sm">
              <span className="text-gray-500 w-16">Store:</span>
              <a
                href={store.storeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 hover:text-indigo-800 underline truncate"
              >
                {store.storeUrl}
              </a>
            </div>
            {store.adminUrl && (
              <div className="flex items-center text-sm">
                <span className="text-gray-500 w-16">Admin:</span>
                <a
                  href={store.adminUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:text-indigo-800 underline truncate"
                >
                  {store.adminUrl}
                </a>
              </div>
            )}
            {store.adminUser && (
              <div className="flex items-center text-sm">
                <span className="text-gray-500 w-16">User:</span>
                <span className="font-mono text-gray-700">{store.adminUser}</span>
              </div>
            )}
          </div>
        )}

        {/* Error message */}
        {store.status === 'failed' && store.errorMessage && (
          <div className="mb-3">
            <button
              onClick={() => setShowError(!showError)}
              className="text-sm text-red-600 hover:text-red-800 underline"
            >
              {showError ? 'Hide error' : 'Show error'}
            </button>
            {showError && (
              <div className="mt-1 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700 font-mono break-all">
                {store.errorMessage}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <span className="text-xs text-gray-400">Created {createdAt}</span>
          <div className="flex space-x-2">
            {store.status === 'failed' && (
              <button
                onClick={() => retryMutation.mutate(store.id)}
                disabled={retryMutation.isPending}
                className="px-3 py-1 text-xs font-medium text-yellow-700 bg-yellow-100 rounded-lg hover:bg-yellow-200 transition-colors disabled:opacity-50"
              >
                Retry
              </button>
            )}
            {store.status !== 'deleting' && (
              <button
                onClick={() => setShowDelete(true)}
                className="px-3 py-1 text-xs font-medium text-red-700 bg-red-100 rounded-lg hover:bg-red-200 transition-colors"
              >
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={showDelete}
        storeName={store.name}
        storeId={store.id}
        onClose={() => setShowDelete(false)}
      />
    </>
  );
}
