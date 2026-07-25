import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

interface AppLockContextValue {
  isLocked: boolean;
  isLockAvailable: boolean;
  unlock: () => Promise<void>;
}

const AppLockContext = createContext<AppLockContextValue | undefined>(undefined);

// Set to false while developing on a simulator/emulator without biometrics enrolled,
// or if you want to make the lock screen optional per-user later.
const LOCK_ENABLED = true;

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [isLocked, setIsLocked] = useState(LOCK_ENABLED);
  const [isLockAvailable, setIsLockAvailable] = useState(false);
  const [checkedAvailability, setCheckedAvailability] = useState(false);
  const appState = useRef(AppState.currentState);

  // Check once on mount whether the device actually has a lock mechanism
  // (biometric enrolled OR device passcode/pattern/PIN set).
  useEffect(() => {
    (async () => {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      // isEnrolled covers biometrics; if false, authenticateAsync will still
      // fall back to device passcode as long as the device has one set,
      // but there's no direct "has passcode" check, so we rely on the
      // authenticate call itself to fail gracefully if nothing is set up.
      const available = LOCK_ENABLED && (hasHardware || isEnrolled);
      setIsLockAvailable(available);
      setCheckedAvailability(true);
      // If there's no lock mechanism at all on the device, don't trap the user.
      if (!available) setIsLocked(false);
    })();
  }, []);

  const unlock = useCallback(async () => {
    if (!LOCK_ENABLED) {
      setIsLocked(false);
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock MaturityTrack',
      // Allows falling back to device PIN/pattern/passcode if biometrics fail or aren't set up.
      disableDeviceFallback: false,
      cancelLabel: 'Cancel',
    });
    if (result.success) {
      setIsLocked(false);
    }
    // If it fails or is cancelled, isLocked stays true and the lock screen remains.
  }, []);

  // Re-lock whenever the app comes back from the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const cameToForeground =
        appState.current.match(/inactive|background/) && nextState === 'active';
      if (cameToForeground && LOCK_ENABLED && isLockAvailable) {
        setIsLocked(true);
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, [isLockAvailable]);

  // Don't show a lock screen until we've actually checked whether locking is possible.
  const effectiveLocked = checkedAvailability ? isLocked : false;

  return (
    <AppLockContext.Provider value={{ isLocked: effectiveLocked, isLockAvailable, unlock }}>
      {children}
    </AppLockContext.Provider>
  );
}

export function useAppLock() {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used within AppLockProvider');
  return ctx;
}
