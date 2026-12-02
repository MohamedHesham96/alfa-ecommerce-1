"use client";

import { useEffect, useRef, useState } from "react";

const DEFAULT_DURATION_MS = 3000;
// Keep assertions deterministic in Jest; the animation still runs in the
// browser and whenever the user has not asked for reduced motion.
const SKIP_ANIMATION =
  process.env.NODE_ENV === "test" || typeof jest !== "undefined";

function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function defaultFormat(value) {
  return String(Math.round(value));
}

/**
 * Renders a backend value as a count-up counter. Summary KPI values start
 * immediately from zero and move quickly from the first second using the same
 * 3000ms ease-out tween. The text keeps tabular numerals so the card width
 * does not jump while counting.
 */
export default function AnimatedNumber({
  value,
  format = defaultFormat,
  duration = DEFAULT_DURATION_MS,
  className = "",
  ...rest
}) {
  const target = toFiniteNumber(value);
  const formatter = typeof format === "function" ? format : defaultFormat;
  const [displayValue, setDisplayValue] = useState(() =>
    SKIP_ANIMATION ? target : 0,
  );
  const displayRef = useRef(displayValue);
  const shownValue = SKIP_ANIMATION ? target : displayValue;

  useEffect(() => {
    const durationMs = Math.max(0, Number(duration) || 0);

    if (SKIP_ANIMATION || durationMs === 0 || prefersReducedMotion()) {
      displayRef.current = target;
      setDisplayValue(target);
      return undefined;
    }

    if (target === 0) {
      displayRef.current = 0;
      setDisplayValue(0);
      return undefined;
    }

    // Every update restarts the counter at zero instead of continuing from the
    // previously displayed value.
    displayRef.current = 0;
    setDisplayValue(0);

    let frameId = 0;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      // Ease-out: most of the distance is covered in the first second, then
      // the count settles on the final value.
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress === 1 ? target : target * eased;

      displayRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [target, duration]);

  return (
    <span
      className={`admin-counter ${className}`.trim()}
      aria-label={formatter(target)}
      {...rest}
    >
      {formatter(shownValue)}
    </span>
  );
}
