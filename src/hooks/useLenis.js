import { useEffect } from "react";
import Lenis from "@studio-freight/lenis";

// One Lenis smooth-scroll instance for the whole app (previously created at
// module scope in Home.jsx with a never-cancelled requestAnimationFrame loop).
// Skipped entirely when the user prefers reduced motion, and torn down on
// unmount or when that preference changes.
const useLenis = () => {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let lenis = null;
    let frameId = null;

    const start = () => {
      if (lenis) return;

      lenis = new Lenis();

      const raf = (time) => {
        lenis.raf(time);
        frameId = requestAnimationFrame(raf);
      };

      frameId = requestAnimationFrame(raf);
    };

    const stop = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;

      if (lenis) lenis.destroy();
      lenis = null;
    };

    if (!reducedMotion.matches) start();

    const handlePreferenceChange = (event) => {
      if (event.matches) stop();
      else start();
    };

    reducedMotion.addEventListener("change", handlePreferenceChange);

    return () => {
      reducedMotion.removeEventListener("change", handlePreferenceChange);
      stop();
    };
  }, []);
};

export default useLenis;
