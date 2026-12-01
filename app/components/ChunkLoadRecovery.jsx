"use client";

import { useEffect } from "react";

import {
  isRecoverableLoadError,
  reloadForStaleBuild,
} from "../../utils/errorRecovery";

const NEXT_CHUNK_PATH = /\/_next\/static\/(?:chunks|css)\//;

/**
 * Recovers from chunk and RSC mismatches caused by deploying a new build while
 * a visitor still has the previous one loaded. Rendering errors of this class
 * can surface before React mounts an error boundary, so a window listener is
 * the earliest reliable interception point.
 */
export default function ChunkLoadRecovery() {
  useEffect(() => {
    const handleError = (event) => {
      const target = event.target;
      const failedNextChunk =
        target instanceof HTMLScriptElement && NEXT_CHUNK_PATH.test(target.src);

      if (
        failedNextChunk ||
        isRecoverableLoadError(event.error) ||
        isRecoverableLoadError(event.message)
      ) {
        reloadForStaleBuild();
      }
    };

    const handleRejection = (event) => {
      if (isRecoverableLoadError(event.reason)) {
        reloadForStaleBuild();
      }
    };

    window.addEventListener("error", handleError, true);
    window.addEventListener("unhandledrejection", handleRejection);

    return () => {
      window.removeEventListener("error", handleError, true);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return null;
}
