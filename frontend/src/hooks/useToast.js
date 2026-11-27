import { useState, useCallback } from 'react';

/**
 * Simple toast state hook
 * Usage:
 *   const { toast, showToast, clearToast } = useToast();
 *   showToast('Saved!', 'success');
 *   <Toast message={toast.message} type={toast.type} onClose={clearToast} />
 */
export function useToast() {
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
  }, []);

  const clearToast = useCallback(() => {
    setToast({ message: '', type: 'info' });
  }, []);

  return { toast, showToast, clearToast };
}

export default useToast;
