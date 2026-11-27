'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { FilterState } from '@/lib/filters';
import { RESULTS_HEADING_ID } from './Results';
import type { TrialData } from './useTrialData';

/**
 * Moves focus once a change has rendered: to the element named by
 * focusAfterChange (a chip or the results heading) after the next filter
 * change, and to the results heading after a retry that loads the data.
 */
export function useFocusAfterChange(filters: FilterState, data: TrialData) {
  const pendingId = useRef<string | null>(null);
  const afterRetry = useRef(false);

  useEffect(() => {
    const id = pendingId.current;
    if (id === null) return;
    pendingId.current = null;
    document.getElementById(id)?.focus();
  }, [filters]);

  useEffect(() => {
    if (data.status !== 'ready' || !afterRetry.current) return;
    afterRetry.current = false;
    document.getElementById(RESULTS_HEADING_ID)?.focus();
  }, [data]);

  const focusAfterChange = useCallback((id: string) => {
    pendingId.current = id;
  }, []);
  const focusAfterRetry = useCallback(() => {
    afterRetry.current = true;
  }, []);

  return { focusAfterChange, focusAfterRetry };
}
