import { useCallback, useEffect, useRef, useState } from 'react';

export type SteeringMode = 'buttons' | 'tilt';

const DEADZONE_DEG = 4;
const MAX_TILT_DEG = 28;
const SMOOTH_ALPHA = 0.25;

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function getScreenAngle(): number {
  if (typeof window === 'undefined') return 0;
  const screenAngle = window.screen?.orientation?.angle;
  if (typeof screenAngle === 'number') return screenAngle;
  const legacyAngle = (window as unknown as { orientation?: number }).orientation;
  return typeof legacyAngle === 'number' ? legacyAngle : 0;
}

function extractTiltDegrees(e: DeviceOrientationEvent): number | null {
  const angle = getScreenAngle();
  if (angle === 90) {
    return typeof e.beta === 'number' ? e.beta : null;
  }
  if (angle === -90 || angle === 270) {
    return typeof e.beta === 'number' ? -e.beta : null;
  }
  if (angle === 180) {
    return typeof e.gamma === 'number' ? -e.gamma : null;
  }
  // Portrait (0 deg): gamma negative = left tilt, positive = right tilt
  return typeof e.gamma === 'number' ? e.gamma : null;
}

function mapTiltToSteer(deg: number): number {
  const abs = Math.abs(deg);
  if (abs <= DEADZONE_DEG) return 0;
  const norm = Math.min(1, (abs - DEADZONE_DEG) / (MAX_TILT_DEG - DEADZONE_DEG));
  const curved = Math.pow(norm, 1.35);
  // Physics convention: +1 = Left, -1 = Right. Tilting left gives deg < 0, so negate.
  return deg < 0 ? curved : -curved;
}

export function useTiltSteering() {
  const [steeringMode, setSteeringMode] = useState<SteeringMode>('buttons');
  const tiltSteerRef = useRef<number>(0);
  const indicatorRef = useRef<HTMLDivElement | null>(null);

  const activeRef = useRef<boolean>(false);
  const smoothedRawDegRef = useRef<number>(0);
  const zeroOffsetDegRef = useRef<number>(0);
  const fallbackTimerRef = useRef<number | null>(null);
  const listenerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  const detachListener = useCallback(() => {
    activeRef.current = false;
    tiltSteerRef.current = 0;
    if (indicatorRef.current) {
      indicatorRef.current.style.transform = 'translateX(0px)';
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (listenerRef.current) {
      window.removeEventListener('deviceorientation', listenerRef.current);
      listenerRef.current = null;
    }
  }, []);

  const disableTilt = useCallback(() => {
    detachListener();
    setSteeringMode('buttons');
  }, [detachListener]);

  const calibrateZero = useCallback(() => {
    zeroOffsetDegRef.current = smoothedRawDegRef.current;
    tiltSteerRef.current = 0;
    if (indicatorRef.current) {
      indicatorRef.current.style.transform = 'translateX(0px)';
    }
  }, []);

  /**
   * Must be invoked directly from a user click/tap handler for iOS Safari 13+ compatibility.
   */
  const enableTilt = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      disableTilt();
      return false;
    }

    const isSecure =
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isSecure) {
      disableTilt();
      return false;
    }

    const DOE = DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof DOE.requestPermission === 'function') {
      try {
        const permission = await DOE.requestPermission();
        if (permission !== 'granted') {
          disableTilt();
          return false;
        }
      } catch {
        disableTilt();
        return false;
      }
    }

    detachListener();
    zeroOffsetDegRef.current = 0;
    smoothedRawDegRef.current = 0;
    activeRef.current = true;
    let receivedEvent = false;

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (!activeRef.current) return;
      const rawDeg = extractTiltDegrees(e);
      if (rawDeg === null) return;

      if (!receivedEvent) {
        receivedEvent = true;
        if (fallbackTimerRef.current !== null) {
          window.clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
      }

      // Low-pass filter to eliminate hand micro-jitter
      smoothedRawDegRef.current +=
        (rawDeg - smoothedRawDegRef.current) * SMOOTH_ALPHA;

      const relativeDeg = smoothedRawDegRef.current - zeroOffsetDegRef.current;
      const steer = Math.max(-1, Math.min(1, mapTiltToSteer(relativeDeg)));
      tiltSteerRef.current = steer;

      // Update visual indicator directly via DOM ref (zero setState)
      if (indicatorRef.current) {
        // steer +1 (left) -> -26px, steer -1 (right) -> +26px
        const px = -steer * 26;
        indicatorRef.current.style.transform = `translateX(${px.toFixed(1)}px)`;
      }
    };

    listenerRef.current = onOrientation;
    window.addEventListener('deviceorientation', onOrientation);
    setSteeringMode('tilt');

    // Silent fallback to buttons if no sensor events arrive within 1s
    fallbackTimerRef.current = window.setTimeout(() => {
      if (!receivedEvent) {
        disableTilt();
      }
    }, 1000);

    return true;
  }, [detachListener, disableTilt]);

  useEffect(() => {
    return () => {
      detachListener();
    };
  }, [detachListener]);

  return {
    steeringMode,
    tiltSteerRef,
    indicatorRef,
    enableTilt,
    disableTilt,
    calibrateZero,
  };
}
