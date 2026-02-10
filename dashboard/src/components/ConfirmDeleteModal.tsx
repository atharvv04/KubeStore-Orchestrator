import { useDeleteStore } from '../hooks/useStores';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  storeName: string;
  storeId: string;
  onClose: () => void;
}

export function ConfirmDeleteModal({
  isOpen,
  storeName,
  storeId,
  onClose,
}: ConfirmDeleteModalProps) {
  const deleteStore = useDeleteStore();

  if (!isOpen) return null;

  const handleDelete = async () => {
    try {
      await deleteStore.mutateAsync(storeId);
      onClose();
    } catch {
      // Error handled by React Query
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4">
        <div
          className="fixed inset-0 bg-black bg-opacity-40 transition-opacity"
          onClick={onClose}
        />
        <div className="relative bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 z-10">
          <h2 className="text-lg font-semibold mb-2 text-red-600">
            Delete Store
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Are you sure you want to delete{' '}
            <span className="font-semibold">{storeName}</span>? This will remove
            all resources including the database. This action cannot be undone.
          </p>

          <div className="flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleteStore.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
            >
              {deleteStore.isPending ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
