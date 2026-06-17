import { useState, useEffect, useCallback } from "react";

export function useExitAnimation(isOpen: boolean, duration = 150) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsExiting(false);
    } else if (shouldRender) {
      setIsExiting(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsExiting(false);
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [isOpen, duration]);

  return { shouldRender, isExiting };
}

export function useDeleteAnimation() {
  const [deletingIds, setDeletingIds] = useState<Set<number>>(new Set());

  const startDelete = useCallback((id: number, onComplete: () => void) => {
    setDeletingIds(prev => new Set(prev).add(id));
    setTimeout(() => {
      setDeletingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      onComplete();
    }, 200);
  }, []);

  return { deletingIds, startDelete };
}
