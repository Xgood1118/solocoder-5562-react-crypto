import { useEffect, useState, useCallback } from 'react';
import { useAppStore } from '@/store';

export function useAutoLock() {
  const isLocked = useAppStore((s) => s.isLocked);
  const checkAutoLock = useAppStore((s) => s.checkAutoLock);
  const lock = useAppStore((s) => s.lock);
  const updateActivity = useAppStore((s) => s.updateActivity);
  const lastActivity = useAppStore((s) => s.lastActivity);
  const lockTimeout = useAppStore((s) => s.lockTimeout);

  const [timeUntilLock, setTimeUntilLock] = useState(0);

  const unlock = useCallback(() => {
    useAppStore.getState().setLocked(false);
    useAppStore.getState().updateActivity();
  }, []);

  useEffect(() => {
    const handleActivity = () => {
      updateActivity();
    };

    const events = ['mousemove', 'keydown', 'click', 'touch'] as const;
    events.forEach((event) => window.addEventListener(event, handleActivity));

    return () => {
      events.forEach((event) => window.removeEventListener(event, handleActivity));
    };
  }, [updateActivity]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (checkAutoLock()) {
        lock();
      }
      const remaining = lockTimeout - (Date.now() - lastActivity);
      setTimeUntilLock(Math.max(0, remaining));
    }, 30_000);

    return () => clearInterval(interval);
  }, [checkAutoLock, lock, lastActivity, lockTimeout]);

  return { isLocked, lock, unlock, timeUntilLock };
}
