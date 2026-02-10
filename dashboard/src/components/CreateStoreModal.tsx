import { useState } from 'react';
import { useCreateStore } from '../hooks/useStores';

interface CreateStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateStoreModal({ isOpen, onClose }: CreateStoreModalProps) {
  const [name, setName] = useState('');
  const [engine, setEngine] = useState('woocommerce');
  const [error, setError] = useState('');
  const createStore = useCreateStore();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Store name is required');
      return;
    }

    if (!/^[a-zA-Z0-9-]{1,20}$/.test(name)) {
      setError('Name must be alphanumeric with hyphens, max 20 chars');
      return;
    }

    try {
      await createStore.mutateAsync({ name: name.trim(), engine });
      setName('');
      setEngine('woocommerce');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create store');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black bg-opacity-40 transition-opacity"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="relative bg-white rounded-xl shadow-2xl max-w-md w-full p-6 z-10">
          <h2 className="text-xl font-semibold mb-4">Create New Store</h2>

          <form onSubmit={handleSubmit}>
            {/* Store Name */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Store Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="my-awesome-store"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                maxLength={20}
                autoFocus
              />
              <p className="mt-1 text-xs text-gray-500">
                Alphanumeric and hyphens only, max 20 characters
              </p>
            </div>

            {/* Engine Selector */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Store Engine
              </label>
              <div className="space-y-2">
                <label className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-gray-50 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
                  <input
                    type="radio"
                    name="engine"
                    value="woocommerce"
                    checked={engine === 'woocommerce'}
                    onChange={() => setEngine('woocommerce')}
                    className="mr-3"
                  />
                  <div>
                    <div className="font-medium">WooCommerce</div>
                    <div className="text-xs text-gray-500">
                      WordPress + WooCommerce ecommerce
                    </div>
                  </div>
                </label>
                <label className="flex items-center p-3 border rounded-lg cursor-not-allowed opacity-50">
                  <input
                    type="radio"
                    name="engine"
                    value="medusa"
                    disabled
                    className="mr-3"
                  />
                  <div>
                    <div className="font-medium">
                      MedusaJS{' '}
                      <span className="text-xs bg-gray-200 px-1.5 py-0.5 rounded">
                        Coming Soon
                      </span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Headless ecommerce platform
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createStore.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {createStore.isPending ? 'Creating...' : 'Create Store'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
