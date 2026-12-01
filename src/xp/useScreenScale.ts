import { useEffect, useState } from 'react';

/** XP's reference screen: everything is designed at 1x for 1024x768. */
const BASE_WIDTH = 1024;
const BASE_HEIGHT = 768;

/** Below this real width we treat the device as a phone. */
const PHONE_BREAKPOINT = 640;
/** On phones the virtual screen is this wide, so 11px text stays readable. */
const PHONE_VIRTUAL_WIDTH = 360;

export interface ScreenScale {
  /** Multiplier applied to the native 1x XP sizes. */
  scale: number;
  /** Size of the virtual XP screen in 1x pixels. */
  width: number;
  height: number;
  phone: boolean;
}

function measure(): ScreenScale {
  const realW = window.innerWidth;
  const realH = window.innerHeight;
  const phone = realW < PHONE_BREAKPOINT;
  const fit = phone
    ? realW / PHONE_VIRTUAL_WIDTH
    : Math.min(realW / BASE_WIDTH, realH / BASE_HEIGHT);
  // Never shrink below 1x: on small screens XP gets a smaller desktop instead.
  const scale = Math.max(1, fit);
  return { scale, width: realW / scale, height: realH / scale, phone };
}

/**
 * Auto-fit scaling: the XP screen keeps its exact proportions and is
 * zoomed as one unit, like XP running full screen at 1024x768.
 */
export function useScreenScale(): ScreenScale {
  const [value, setValue] = useState(measure);

  useEffect(() => {
    const update = () => setValue(measure());
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return value;
}
