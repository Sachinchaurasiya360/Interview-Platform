/**
 * Custom hook for managing proctoring functionality in the chat
 */

import { useRef, useCallback, useState, useEffect } from "react";
import { ProctoringEngine } from "../../proctoring/ProctoringEngine";
import type {
  ProctoringEvent,
  ProctoringStats,
  ProctoringEventType,
} from "../../proctoring";

interface UseProctoringOptions {
  isInterviewMode: boolean;
  isActive: boolean;
}

export const useProctoring = (options: UseProctoringOptions) => {
  const { isInterviewMode, isActive } = options;

  const proctoringEngineRef = useRef<ProctoringEngine | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [proctoringScore, setProctoringScore] = useState(0);
  const [proctoringStats, setProctoringStats] =
    useState<ProctoringStats | null>(null);
  const [recentEvents, setRecentEvents] = useState<ProctoringEvent[]>([]);
  const [isProctoringMinimized, setIsProctoringMinimized] = useState(false);

  const initializeProctoring = useCallback(
    async (mediaStream: MediaStream) => {
      if (!isInterviewMode || !isActive) return;

      try {
        // Initialize proctoring engine
        if (!proctoringEngineRef.current) {
          const engine = new ProctoringEngine({
            frameRate: 10,
            scoringThreshold: 75,
          });

          // Subscribe to detection events
          const eventTypes: ProctoringEventType[] = [
            "no_face_detected",
            "multiple_faces_detected",
            "looking_away",
            "excessive_movement",
            "suspicious_gaze",
            "tab_switched",
            "window_blur",
            "poor_lighting",
            "suspicious_behavior_threshold",
          ];

          eventTypes.forEach((eventType) => {
            engine.on(eventType, (event: ProctoringEvent) => {
              setRecentEvents((prev) => [event, ...prev].slice(0, 20));
            });
          });

          engine.on("engine_started", () => {
            console.log("Proctoring engine started successfully");
          });

          engine.on("engine_stopped", () => {
            console.log("Proctoring engine stopped");
          });

          proctoringEngineRef.current = engine;
        }

        // Start monitoring using media stream directly
        await proctoringEngineRef.current.start(mediaStream);

        // Start polling for score and stats updates
        const pollInterval = setInterval(() => {
          if (proctoringEngineRef.current) {
            const score = proctoringEngineRef.current.getScore();
            const stats = proctoringEngineRef.current.getStats();
            setProctoringScore(score);
            setProctoringStats(stats);
          }
        }, 2000);

        // Store interval reference for cleanup
        (proctoringEngineRef.current as any).pollInterval = pollInterval;

        console.log("Proctoring monitoring started");
      } catch (error) {
        console.error("Failed to initialize proctoring:", error);
      }
    },
    [isInterviewMode, isActive],
  );

  const stopProctoring = useCallback(() => {
    if (proctoringEngineRef.current) {
      // Clear polling interval
      const pollInterval = (proctoringEngineRef.current as any).pollInterval;
      if (pollInterval) {
        clearInterval(pollInterval);
      }

      proctoringEngineRef.current.stop();
      proctoringEngineRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.remove();
      videoRef.current = null;
    }

    setProctoringScore(0);
    setProctoringStats(null);
    setRecentEvents([]);
  }, []);

  const toggleProctoringVisibility = useCallback(() => {
    setIsProctoringMinimized((prev) => !prev);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopProctoring();
    };
  }, [stopProctoring]);

  return {
    initializeProctoring,
    stopProctoring,
    proctoringScore,
    proctoringStats,
    recentEvents,
    isProctoringMinimized,
    toggleProctoringVisibility,
    isProctoringActive:
      isInterviewMode && isActive && !!proctoringEngineRef.current,
  };
};
