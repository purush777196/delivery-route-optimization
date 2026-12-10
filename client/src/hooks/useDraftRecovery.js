import { useCallback, useEffect, useRef, useState } from 'react';

const DRAFT_KEY = 'delivery-route-draft';
const DRAFT_TIMESTAMP_KEY = 'delivery-route-draft-timestamp';
const DEBOUNCE_MS = 800;

export default function useDraftRecovery(stops, optimizedRoute) {
  const [draftExists, setDraftExists] = useState(false);
  const [draftTimestamp, setDraftTimestamp] = useState(null);
  const [showRecoveryBanner, setShowRecoveryBanner] = useState(false);
  const debounceRef = useRef(null);
  const lastSavedRef = useRef(null);

  // Check for existing draft on mount
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    const timestamp = localStorage.getItem(DRAFT_TIMESTAMP_KEY);
    if (saved && timestamp) {
      setDraftExists(true);
      setDraftTimestamp(Number(timestamp));
      // Show banner after a brief delay so UI settles
      setTimeout(() => setShowRecoveryBanner(true), 500);
    }
  }, []);

  // Debounced save to localStorage
  const saveDraft = useCallback(
    (currentStops) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        const draftData = {
          stops: currentStops,
          savedAt: Date.now(),
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draftData));
        localStorage.setItem(DRAFT_TIMESTAMP_KEY, String(draftData.savedAt));
        lastSavedRef.current = draftData.savedAt;
        setDraftExists(true);
        setDraftTimestamp(draftData.savedAt);
      }, DEBOUNCE_MS);
    },
    [DEBOUNCE_MS]
  );

  // Restore draft to stops
  const restoreDraft = useCallback(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (!saved) return null;
    try {
      const { stops: draftStops } = JSON.parse(saved);
      if (Array.isArray(draftStops) && draftStops.length > 0) {
        clearDraft();
        return draftStops;
      }
    } catch {
      // Ignore corrupt draft
    }
    return null;
  }, []);

  // Clear draft from localStorage
  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(DRAFT_TIMESTAMP_KEY);
    lastSavedRef.current = null;
    setDraftExists(false);
    setDraftTimestamp(null);
    setShowRecoveryBanner(false);
  }, []);

  // Dismiss banner without restoring
  const dismissBanner = useCallback(() => {
    setShowRecoveryBanner(false);
  }, []);

  // Auto-save when stops change (but not when we just restored or cleared)
  useEffect(() => {
    if (stops.length > 0) {
      // Don't auto-save immediately after restore - wait for user changes
      const now = Date.now();
      if (!lastSavedRef.current || now - lastSavedRef.current > DEBOUNCE_MS) {
        saveDraft(stops);
      }
    }
  }, [stops, saveDraft]);

  // Clear draft when route is successfully saved/optimized
  useEffect(() => {
    if (optimizedRoute) {
      clearDraft();
    }
  }, [optimizedRoute, clearDraft]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return {
    draftExists,
    draftTimestamp,
    showRecoveryBanner,
    saveDraft,
    restoreDraft,
    clearDraft,
    dismissBanner,
  };
}