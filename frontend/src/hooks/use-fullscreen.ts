import * as React from "react";

/** Shows one element full screen. Esc leaves it, handled by the browser. */
export function useFullscreen<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [isActive, setIsActive] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setIsActive(!!ref.current && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggle = React.useCallback(() => {
    // A refusal (e.g. blocked by the browser) simply leaves the page as it is.
    const change = document.fullscreenElement ? document.exitFullscreen() : ref.current?.requestFullscreen();
    change?.catch(() => {});
  }, []);

  // Phones such as iPhone cannot full-screen an element, so the button is hidden there.
  const isSupported = typeof document !== "undefined" && document.fullscreenEnabled;

  return { ref, isActive, isSupported, toggle };
}
