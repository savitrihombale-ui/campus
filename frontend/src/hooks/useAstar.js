import { useState, useCallback } from 'react';
import { findAstarPath } from '../api/navigation';

/**
 * Custom hook for A* route calculation
 */
export function useAstar() {
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const calculate = useCallback(async (fromCode, toCode, wheelchair = false) => {
    if (!fromCode || !toCode) {
      setError('Please select both a start and destination location.');
      return null;
    }
    setError('');
    setLoading(true);
    setRoute(null);
    try {
      const res = await findAstarPath({ fromCode, toCode, wheelchair });
      setRoute(res.data);
      return res.data;
    } catch (e) {
      setError('Route calculation failed. Please try again.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setRoute(null);
    setError('');
  }, []);

  return { route, loading, error, calculate, reset };
}

export default useAstar;
