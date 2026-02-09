/**
 * Proctoring Engine Usage Example
 *
 * This file demonstrates how to integrate the proctoring module
 * with your existing interview system WITHOUT modifying any existing components.
 */

import { ProctoringEngine } from "./index";
import type { ProctoringEvent } from "./index";

/**
 * Simple usage example - integrate with existing video stream
 */
export class ProctoringIntegration {
  private engine: ProctoringEngine | null = null;
  private isMonitoring: boolean = false;

  constructor() {
    this.engine = new ProctoringEngine({
      enableFaceDetection: true,
      enableGazeTracking: true,
      enableMotionDetection: true,
      enableLightingAnalysis: true,
      enableTabSwitchDetection: true,
      frameRate: 10, // Adjust based on performance needs
      scoringThreshold: 100,
    });

    this.setupEventHandlers();
  }

  /**
   * Start monitoring using existing webcam stream
   * Call this when interview begins
   */
  async startMonitoring(mediaStream: MediaStream): Promise<void> {
    if (this.isMonitoring || !this.engine) return;

    try {
      await this.engine.start(mediaStream);
      this.isMonitoring = true;
      console.log("🔍 Proctoring started");
    } catch (error) {
      console.error("Failed to start proctoring:", error);
      throw error;
    }
  }

  /**
   * Stop monitoring
   * Call this when interview ends
   */
  stopMonitoring(): void {
    if (!this.isMonitoring || !this.engine) return;

    this.engine.stop();
    this.isMonitoring = false;
    console.log("🔍 Proctoring stopped");
  }

  /**
   * Get current suspicious behavior score (0-100+)
   */
  getSuspiciousScore(): number {
    return this.engine?.getScore() || 0;
  }

  /**
   * Get session statistics
   */
  getSessionStats() {
    return this.engine?.getStats() || null;
  }

  /**
   * Reset scoring (useful between interview sessions)
   */
  resetScoring(): void {
    this.engine?.reset();
  }

  private setupEventHandlers(): void {
    if (!this.engine) return;

    // Handle face detection events
    this.engine.on("no_face_detected", this.handleNoFace.bind(this));
    this.engine.on(
      "multiple_faces_detected",
      this.handleMultipleFaces.bind(this),
    );
    this.engine.on("looking_away", this.handleLookingAway.bind(this));

    // Handle movement events
    this.engine.on(
      "excessive_movement",
      this.handleExcessiveMovement.bind(this),
    );

    // Handle gaze events
    this.engine.on("suspicious_gaze", this.handleSuspiciousGaze.bind(this));

    // Handle tab/window events
    this.engine.on("tab_switched", this.handleTabSwitch.bind(this));
    this.engine.on("window_blur", this.handleWindowBlur.bind(this));

    // Handle lighting events
    this.engine.on("poor_lighting", this.handlePoorLighting.bind(this));

    // Handle threshold exceeded
    this.engine.on(
      "suspicious_behavior_threshold",
      this.handleThresholdExceeded.bind(this),
    );
  }

  private handleNoFace(event: ProctoringEvent): void {
    console.warn("⚠️ No face detected");
    // Could show a subtle warning in UI
    this.notifyProctorEvent("No face visible", "warning");
  }

  private handleMultipleFaces(event: ProctoringEvent): void {
    console.warn("⚠️ Multiple faces detected");
    // Could flag for review
    this.notifyProctorEvent("Multiple people detected", "error");
  }

  private handleLookingAway(event: ProctoringEvent): void {
    console.warn("⚠️ Candidate looking away");
    // Could show reminder to look at camera
    this.notifyProctorEvent("Looking away from camera", "warning");
  }

  private handleExcessiveMovement(event: ProctoringEvent): void {
    console.warn("⚠️ Excessive movement detected");
    this.notifyProctorEvent("Too much movement", "info");
  }

  private handleSuspiciousGaze(event: ProctoringEvent): void {
    console.warn("⚠️ Suspicious gaze pattern");
    this.notifyProctorEvent("Unusual eye movement", "warning");
  }

  private handleTabSwitch(event: ProctoringEvent): void {
    console.warn("🚨 Tab switched!");
    // This is a serious violation
    this.notifyProctorEvent("Switched to another tab/application", "error");
  }

  private handleWindowBlur(event: ProctoringEvent): void {
    console.warn("⚠️ Window lost focus");
    this.notifyProctorEvent("Window lost focus", "warning");
  }

  private handlePoorLighting(event: ProctoringEvent): void {
    console.warn("⚠️ Poor lighting conditions");
    this.notifyProctorEvent("Poor lighting - please improve", "info");
  }

  private handleThresholdExceeded(event: ProctoringEvent): void {
    console.error("🚨 Suspicious behavior threshold exceeded!");
    // This could trigger an automatic alert to proctors
    this.notifyProctorEvent("High suspicious activity detected", "critical");
  }

  /**
   * Example method to integrate with your existing notification system
   * Replace this with your own notification/alerting mechanism
   */
  private notifyProctorEvent(
    message: string,
    severity: "info" | "warning" | "error" | "critical",
  ): void {
    // Example: Could integrate with your existing toast system
    // Example: Could send to analytics/logging system
    // Example: Could display in a proctoring panel

    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${severity.toUpperCase()}: ${message}`);

    // Example integration with react-hot-toast (if available)
    // toast[severity === 'critical' ? 'error' : severity](message);

    // Example: Send to parent component via callback
    // this.onProctoringEvent?.(message, severity);

    // Example: Store in session logs
    // sessionStorage.setItem('proctoring-events', JSON.stringify([
    //   ...existingEvents,
    //   { message, severity, timestamp }
    // ]));
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.stopMonitoring();
    this.engine = null;
  }
}

/**
 * React Hook Example
 * Shows how to integrate with React components
 */
export function useProctoringMonitor() {
  const proctoringRef = useRef<ProctoringIntegration | null>(null);

  const startMonitoring = useCallback(async (mediaStream: MediaStream) => {
    if (!proctoringRef.current) {
      proctoringRef.current = new ProctoringIntegration();
    }

    await proctoringRef.current.startMonitoring(mediaStream);
  }, []);

  const stopMonitoring = useCallback(() => {
    proctoringRef.current?.stopMonitoring();
  }, []);

  const getScore = useCallback(() => {
    return proctoringRef.current?.getSuspiciousScore() || 0;
  }, []);

  const getStats = useCallback(() => {
    return proctoringRef.current?.getSessionStats() || null;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      proctoringRef.current?.destroy();
    };
  }, []);

  return {
    startMonitoring,
    stopMonitoring,
    getScore,
    getStats,
  };
}

// Example integration in your existing Chat component:
/*
function Chat() {
  const proctoring = useProctoringMonitor();
  
  useEffect(() => {
    // When webcam stream is available
    if (stream && isInterviewMode) {
      proctoring.startMonitoring(stream);
    }
    
    return () => {
      proctoring.stopMonitoring();
    };
  }, [stream, isInterviewMode]);
  
  // Rest of your existing Chat component logic...
}
*/
