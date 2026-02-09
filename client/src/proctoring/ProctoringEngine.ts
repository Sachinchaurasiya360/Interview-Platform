/**
 * Main Proctoring Engine
 * Orchestrates all detection modules and provides unified interface
 */

import {
  EventEmitter,
  ProctoringEventType,
  EventCallback,
  ProctoringEvent,
} from "./events";
import { ScoringEngine } from "./scoring";
import { FaceDetector } from "./detectors/face";
import { GazeDetector } from "./detectors/gaze";
import { MotionDetector } from "./detectors/motion";
import { LightingDetector } from "./detectors/light";

export interface ProctoringConfig {
  enableFaceDetection: boolean;
  enableGazeTracking: boolean;
  enableMotionDetection: boolean;
  enableLightingAnalysis: boolean;
  enableTabSwitchDetection: boolean;
  frameRate: number; // FPS for analysis
  scoringThreshold: number;
}

export interface ProctoringStats {
  totalEvents: number;
  severityBreakdown: Record<"low" | "medium" | "high", number>;
  detectionBreakdown: Record<string, number>;
  sessionDuration: number;
  currentScore: number;
  isThresholdExceeded: boolean;
}

export class ProctoringEngine {
  private config: ProctoringConfig;
  private eventEmitter: EventEmitter;
  private scoringEngine: ScoringEngine;

  // Detection modules
  private faceDetector: FaceDetector | null = null;
  private gazeDetector: GazeDetector | null = null;
  private motionDetector: MotionDetector | null = null;
  private lightingDetector: LightingDetector | null = null;

  // Runtime state
  private isRunning: boolean = false;
  private mediaStream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private animationFrameId: number | null = null;
  private worker: Worker | null = null;
  private sessionStartTime: number = 0;
  private frameCount: number = 0;
  private lastFrameTime: number = 0;

  // Tab/Window detection
  private tabSwitchListeners: Array<() => void> = [];

  // Statistics
  private stats: ProctoringStats = {
    totalEvents: 0,
    severityBreakdown: { low: 0, medium: 0, high: 0 },
    detectionBreakdown: {},
    sessionDuration: 0,
    currentScore: 0,
    isThresholdExceeded: false,
  };

  constructor(config?: Partial<ProctoringConfig>) {
    this.config = {
      enableFaceDetection: true,
      enableGazeTracking: true,
      enableMotionDetection: true,
      enableLightingAnalysis: true,
      enableTabSwitchDetection: true,
      frameRate: 10, // 10 FPS for performance
      scoringThreshold: 100,
      ...config,
    };

    this.eventEmitter = new EventEmitter();
    this.scoringEngine = new ScoringEngine({
      threshold: this.config.scoringThreshold,
    });

    this.initializeDetectors();
    this.setupEventListeners();
  }

  /**
   * Start proctoring with the provided media stream
   */
  async start(stream: MediaStream): Promise<void> {
    if (this.isRunning) {
      console.warn("Proctoring engine already running");
      return;
    }

    try {
      this.mediaStream = stream;
      this.sessionStartTime = Date.now();
      this.frameCount = 0;

      // Create video element to process stream
      this.videoElement = document.createElement("video");
      this.videoElement.srcObject = stream;
      this.videoElement.autoplay = true;
      this.videoElement.muted = true;
      this.videoElement.playsInline = true;

      // Wait for video to load
      await new Promise<void>((resolve, reject) => {
        this.videoElement!.onloadedmetadata = () => resolve();
        this.videoElement!.onerror = reject;
        setTimeout(() => reject(new Error("Video load timeout")), 5000);
      });

      this.isRunning = true;

      // Start detection loop
      this.startDetectionLoop();

      // Setup tab/window detection
      if (this.config.enableTabSwitchDetection) {
        this.setupTabSwitchDetection();
      }

      this.eventEmitter.emit("engine_started", {
        severity: "low",
        description: "Proctoring engine started successfully",
      });
    } catch (error) {
      console.error("Failed to start proctoring engine:", error);
      throw error;
    }
  }

  /**
   * Stop proctoring
   */
  stop(): void {
    if (!this.isRunning) return;

    this.isRunning = false;

    // Stop detection loop
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // Clean up detectors
    this.cleanupDetectors();

    // Remove tab/window listeners
    this.cleanupTabSwitchDetection();

    // Clean up video element
    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement = null;
    }

    // Terminate worker
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }

    this.mediaStream = null;

    this.eventEmitter.emit("engine_stopped", {
      severity: "low",
      description: "Proctoring engine stopped",
    });
  }

  /**
   * Add event listener
   */
  on(eventType: ProctoringEventType, callback: EventCallback): void {
    this.eventEmitter.on(eventType, callback);
  }

  /**
   * Remove event listener
   */
  off(eventType: ProctoringEventType, callback: EventCallback): void {
    this.eventEmitter.off(eventType, callback);
  }

  /**
   * Get current suspicious behavior score
   */
  getScore(): number {
    return this.scoringEngine.getCurrentScore();
  }

  /**
   * Get detailed statistics
   */
  getStats(): ProctoringStats {
    this.stats.currentScore = this.getScore();
    this.stats.isThresholdExceeded = this.scoringEngine.isThresholdExceeded();
    this.stats.sessionDuration =
      this.sessionStartTime > 0 ? Date.now() - this.sessionStartTime : 0;

    return { ...this.stats };
  }

  /**
   * Reset scoring and statistics
   */
  reset(): void {
    this.scoringEngine.reset();
    this.stats = {
      totalEvents: 0,
      severityBreakdown: { low: 0, medium: 0, high: 0 },
      detectionBreakdown: {},
      sessionDuration: 0,
      currentScore: 0,
      isThresholdExceeded: false,
    };

    // Reset detectors
    this.faceDetector?.reset?.();
    this.gazeDetector?.reset?.();
    this.motionDetector?.reset?.();
    this.lightingDetector?.reset?.();
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ProctoringConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.scoringEngine.updateConfig({
      threshold: this.config.scoringThreshold,
    });
  }

  private initializeDetectors(): void {
    try {
      if (this.config.enableFaceDetection) {
        this.faceDetector = new FaceDetector();
      }

      if (this.config.enableGazeTracking) {
        this.gazeDetector = new GazeDetector();
      }

      if (this.config.enableMotionDetection) {
        this.motionDetector = new MotionDetector();
      }

      if (this.config.enableLightingAnalysis) {
        this.lightingDetector = new LightingDetector();
      }
    } catch (error) {
      console.error("Failed to initialize detectors:", error);
    }
  }

  private setupEventListeners(): void {
    // Listen to our own events to update scoring and stats
    this.eventEmitter.on(
      "no_face_detected",
      this.handleDetectionEvent.bind(this),
    );
    this.eventEmitter.on(
      "multiple_faces_detected",
      this.handleDetectionEvent.bind(this),
    );
    this.eventEmitter.on("looking_away", this.handleDetectionEvent.bind(this));
    this.eventEmitter.on(
      "excessive_movement",
      this.handleDetectionEvent.bind(this),
    );
    this.eventEmitter.on(
      "suspicious_gaze",
      this.handleDetectionEvent.bind(this),
    );
    this.eventEmitter.on("tab_switched", this.handleDetectionEvent.bind(this));
    this.eventEmitter.on("window_blur", this.handleDetectionEvent.bind(this));
    this.eventEmitter.on("poor_lighting", this.handleDetectionEvent.bind(this));
  }

  private handleDetectionEvent(event: ProctoringEvent): void {
    // Update statistics
    this.stats.totalEvents++;
    this.stats.severityBreakdown[event.severity]++;

    if (!this.stats.detectionBreakdown[event.type]) {
      this.stats.detectionBreakdown[event.type] = 0;
    }
    this.stats.detectionBreakdown[event.type]++;

    // Update scoring
    const intensityMap = { low: 0.5, medium: 1.0, high: 2.0 };
    this.scoringEngine.addScore(event.type, intensityMap[event.severity]);

    // Check for threshold exceeded
    if (this.scoringEngine.isThresholdExceeded()) {
      this.eventEmitter.emit("suspicious_behavior_threshold", {
        severity: "high",
        description: "Suspicious behavior threshold exceeded",
        data: {
          currentScore: this.getScore(),
          threshold: this.scoringEngine.getThreshold(),
          factors: this.scoringEngine.getScoreBreakdown(),
        },
      });
    }
  }

  private startDetectionLoop(): void {
    if (!this.isRunning || !this.videoElement) return;

    const frameInterval = 1000 / this.config.frameRate;
    const now = Date.now();

    // Rate limiting
    if (now - this.lastFrameTime < frameInterval) {
      this.animationFrameId = requestAnimationFrame(() =>
        this.startDetectionLoop(),
      );
      return;
    }

    this.lastFrameTime = now;
    this.frameCount++;

    // Run detections
    this.runDetections().catch((error) => {
      console.error("Detection error:", error);
      this.eventEmitter.emit("face_detection_error", {
        severity: "medium",
        description: "Error during face detection",
        data: { error: error.message },
      });
    });

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(() =>
      this.startDetectionLoop(),
    );
  }

  private async runDetections(): Promise<void> {
    if (!this.videoElement || this.videoElement.readyState < 2) return;

    try {
      // Face detection and related analyses
      if (this.config.enableFaceDetection && this.faceDetector) {
        const { faceData, headPoseData } = await this.faceDetector.detectFaces(
          this.videoElement,
        );

        // Check face count
        if (faceData.faceCount === 0) {
          this.eventEmitter.emit("no_face_detected", {
            severity: "medium",
            description: "No face detected in frame",
            data: faceData,
          });
        } else if (faceData.faceCount > 1) {
          const duration = this.faceDetector.getMultipleFacesDuration();
          if (duration > 3000) {
            // 3 seconds
            this.eventEmitter.emit("multiple_faces_detected", {
              severity: "high",
              description: "Multiple faces detected for extended period",
              data: { ...faceData, duration },
            });
          }
        }

        // Check head pose
        if (
          headPoseData &&
          headPoseData.lookingAway &&
          headPoseData.duration > 2000
        ) {
          this.eventEmitter.emit("looking_away", {
            severity: "medium",
            description: "Looking away for extended period",
            data: headPoseData,
          });
        }

        // Additional analyses only if exactly one face is detected
        if (faceData.faceCount === 1) {
          // We would need face landmarks for these analyses
          // For now, we'll simulate or skip these
        }
      }

      // Lighting analysis
      if (this.config.enableLightingAnalysis && this.lightingDetector) {
        const lightingData = this.lightingDetector.detectLighting(
          this.videoElement,
        );
        if (lightingData && lightingData.quality === "poor") {
          this.eventEmitter.emit("poor_lighting", {
            severity: "low",
            description: "Poor lighting conditions detected",
            data: lightingData,
          });
        }
      }
    } catch (error) {
      console.error("Detection loop error:", error);
    }
  }

  private setupTabSwitchDetection(): void {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        this.eventEmitter.emit("tab_switched", {
          severity: "high",
          description: "User switched to another tab",
          data: { timestamp: Date.now() },
        });
      }
    };

    const handleWindowBlur = () => {
      this.eventEmitter.emit("window_blur", {
        severity: "medium",
        description: "Browser window lost focus",
        data: { timestamp: Date.now() },
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);

    this.tabSwitchListeners = [
      () =>
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        ),
      () => window.removeEventListener("blur", handleWindowBlur),
    ];
  }

  private cleanupTabSwitchDetection(): void {
    this.tabSwitchListeners.forEach((cleanup) => cleanup());
    this.tabSwitchListeners = [];
  }

  private cleanupDetectors(): void {
    this.faceDetector?.destroy?.();
    this.gazeDetector?.reset?.();
    this.motionDetector?.reset?.();
    this.lightingDetector?.destroy?.();
  }

  /**
   * Get engine status
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Get frame processing stats
   */
  getProcessingStats(): { frameCount: number; fps: number } {
    const duration =
      this.sessionStartTime > 0
        ? (Date.now() - this.sessionStartTime) / 1000
        : 0;
    const fps = duration > 0 ? this.frameCount / duration : 0;

    return {
      frameCount: this.frameCount,
      fps: Math.round(fps),
    };
  }
}
