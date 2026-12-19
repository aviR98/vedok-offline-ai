import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    if (typeof AccessibilityInfo?.isReduceMotionEnabled === 'function') {
      Promise.resolve(AccessibilityInfo.isReduceMotionEnabled())
        .then((enabled) => {
          if (active) setReduceMotion(Boolean(enabled));
        })
        .catch(() => {});
    }
    const sub =
      typeof AccessibilityInfo?.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
            if (active) setReduceMotion(Boolean(enabled));
          })
        : null;
    return () => {
      active = false;
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, []);

  return reduceMotion;
}
