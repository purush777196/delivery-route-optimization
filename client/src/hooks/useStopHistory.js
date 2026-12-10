import { useCallback, useRef, useState } from 'react';

const MAX_HISTORY = 30;

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function useStopHistory(initialStops = []) {
  const [history, setHistory] = useState([initialStops]);
  const [index, setIndex] = useState(0);
  const lastPushedRef = useRef(initialStops);

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  const pushSnapshot = useCallback((stops) => {
    if (deepEqual(stops, lastPushedRef.current)) {
      return;
    }
    setHistory((prev) => {
      const next = prev.slice(0, index + 1);
      next.push(stops);
      if (next.length > MAX_HISTORY) {
        next.shift();
      }
      return next;
    });
    setIndex((prev) => Math.min(prev + 1, MAX_HISTORY - 1));
    lastPushedRef.current = stops;
  }, [index]);

  const undo = useCallback(() => {
    if (!canUndo) return null;
    setIndex((prev) => prev - 1);
    return history[index - 1];
  }, [canUndo, history, index]);

  const redo = useCallback(() => {
    if (!canRedo) return null;
    setIndex((prev) => prev + 1);
    return history[index + 1];
  }, [canRedo, history, index]);

  const clearHistory = useCallback((newInitial = []) => {
    setHistory([newInitial]);
    setIndex(0);
    lastPushedRef.current = newInitial;
  }, []);

  return {
    pushSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
  };
}