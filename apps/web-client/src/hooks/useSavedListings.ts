'use client';

import { useState, useEffect, useCallback } from 'react';
import { trackInteraction } from '../lib/api';

const STORAGE_KEY = 'geo_saved_listings';
const EVENT_NAME = 'geo_saved_listings_updated';

function getStoredSavedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error('[useSavedListings] Error parsing saved listings:', err);
    return [];
  }
}

function setStoredSavedIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: ids }));
  } catch (err) {
    console.error('[useSavedListings] Error saving listings:', err);
  }
}

export function useSavedListings() {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Sync state from storage
  const syncFromStorage = useCallback(() => {
    const current = getStoredSavedIds();
    setSavedIds(current);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    syncFromStorage();

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string[]>;
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setSavedIds(customEvent.detail);
      } else {
        syncFromStorage();
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener(EVENT_NAME, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener(EVENT_NAME, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [syncFromStorage]);

  const isSaved = useCallback(
    (id: string) => {
      return savedIds.includes(id);
    },
    [savedIds]
  );

  const toggleSave = useCallback(
    (id: string) => {
      const current = getStoredSavedIds();
      const exists = current.includes(id);
      const next = exists ? current.filter((item) => item !== id) : [...current, id];
      setStoredSavedIds(next);
      setSavedIds(next);

      if (!exists) {
        // Track SAVE interaction for analytics & recommendation
        trackInteraction(id, 'SAVE');
      }

      return !exists;
    },
    []
  );

  const removeSaved = useCallback((id: string) => {
    const current = getStoredSavedIds();
    const next = current.filter((item) => item !== id);
    setStoredSavedIds(next);
    setSavedIds(next);
  }, []);

  const clearAllSaved = useCallback(() => {
    setStoredSavedIds([]);
    setSavedIds([]);
  }, []);

  return {
    savedIds,
    savedCount: savedIds.length,
    isSaved,
    toggleSave,
    removeSaved,
    clearAllSaved,
    isLoaded,
  };
}
