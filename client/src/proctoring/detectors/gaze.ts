/**
 * Gaze Detection Module
 * Handles eye gaze estimation and tracking
 */

import { GazeData } from "../events";

export interface GazeDetectorConfig {
  gazeThreshold: number; // Threshold for gaze direction change
  suspiciousGazeDuration: number; // milliseconds of suspicious gaze to trigger event
  calibrationFrames: number; // Number of frames for calibration
}

export interface EyeRegion {
  landmarks: Array<{ x: number; y: number; z: number }>;
  center: { x: number; y: number };
  iris?: { x: number; y: number; radius: number };
}

export interface GazeVector {
  x: number;
  y: number;
  confidence: number;
}

export class GazeDetector {
  private config: GazeDetectorConfig;
  private gazeHistory: GazeVector[] = [];
  private suspiciousGazeStart: number = 0;
  private currentGazeDirection: "center" | "left" | "right" | "up" | "down" =
    "center";
  private isCalibrated: boolean = false;
  private baselineGaze: GazeVector | null = null;

  // Eye landmark indices (MediaPipe Face Mesh)
  private readonly LEFT_EYE_INDICES = [
    33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246,
  ];
  private readonly RIGHT_EYE_INDICES = [
    362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384,
    398,
  ];
  private readonly LEFT_IRIS_INDICES = [474, 475, 476, 477];
  private readonly RIGHT_IRIS_INDICES = [469, 470, 471, 472];

  constructor(config?: Partial<GazeDetectorConfig>) {
    this.config = {
      gazeThreshold: 0.3,
      suspiciousGazeDuration: 2000, // 2 seconds
      calibrationFrames: 30,
      ...config,
    };
  }

  detectGaze(
    faceLandmarks: Array<{ x: number; y: number; z: number }>,
  ): GazeData {
    const leftEye = this.extractEyeRegion(
      faceLandmarks,
      this.LEFT_EYE_INDICES,
      this.LEFT_IRIS_INDICES,
    );
    const rightEye = this.extractEyeRegion(
      faceLandmarks,
      this.RIGHT_EYE_INDICES,
      this.RIGHT_IRIS_INDICES,
    );

    const gazeVector = this.calculateGazeVector(leftEye, rightEye);

    // Add to history for calibration
    this.gazeHistory.push(gazeVector);
    if (this.gazeHistory.length > this.config.calibrationFrames) {
      this.gazeHistory.shift();
    }

    // Calibrate if not done yet
    if (
      !this.isCalibrated &&
      this.gazeHistory.length >= this.config.calibrationFrames
    ) {
      this.calibrate();
    }

    const gazeDirection = this.classifyGazeDirection(gazeVector);
    const duration = this.updateGazeTracking(gazeDirection);

    return {
      direction: gazeDirection,
      confidence: gazeVector.confidence,
      duration,
    };
  }

  private extractEyeRegion(
    landmarks: Array<{ x: number; y: number; z: number }>,
    eyeIndices: number[],
    irisIndices: number[],
  ): EyeRegion {
    const eyeLandmarks = eyeIndices.map((index) => landmarks[index]);

    // Calculate eye center
    const center = {
      x:
        eyeLandmarks.reduce((sum, landmark) => sum + landmark.x, 0) /
        eyeLandmarks.length,
      y:
        eyeLandmarks.reduce((sum, landmark) => sum + landmark.y, 0) /
        eyeLandmarks.length,
    };

    // Extract iris if available (MediaPipe Face Mesh v2 feature)
    let iris: { x: number; y: number; radius: number } | undefined;
    if (irisIndices.length > 0 && landmarks[irisIndices[0]]) {
      const irisLandmarks = irisIndices.map((index) => landmarks[index]);
      const irisCenter = {
        x:
          irisLandmarks.reduce((sum, landmark) => sum + landmark.x, 0) /
          irisLandmarks.length,
        y:
          irisLandmarks.reduce((sum, landmark) => sum + landmark.y, 0) /
          irisLandmarks.length,
      };

      // Estimate iris radius
      const distances = irisLandmarks.map((landmark) =>
        Math.sqrt(
          Math.pow(landmark.x - irisCenter.x, 2) +
            Math.pow(landmark.y - irisCenter.y, 2),
        ),
      );
      const radius =
        distances.reduce((sum, d) => sum + d, 0) / distances.length;

      iris = { ...irisCenter, radius };
    }

    return {
      landmarks: eyeLandmarks,
      center,
      iris,
    };
  }

  private calculateGazeVector(
    leftEye: EyeRegion,
    rightEye: EyeRegion,
  ): GazeVector {
    // Use iris position if available, otherwise estimate from eye shape
    let gazeX = 0;
    let gazeY = 0;
    let confidence = 0.5; // Base confidence

    if (leftEye.iris && rightEye.iris) {
      // High accuracy method using iris tracking
      const leftGazeX =
        (leftEye.iris.x - leftEye.center.x) / (leftEye.iris.radius * 2);
      const leftGazeY =
        (leftEye.iris.y - leftEye.center.y) / (leftEye.iris.radius * 2);

      const rightGazeX =
        (rightEye.iris.x - rightEye.center.x) / (rightEye.iris.radius * 2);
      const rightGazeY =
        (rightEye.iris.y - rightEye.center.y) / (rightEye.iris.radius * 2);

      gazeX = (leftGazeX + rightGazeX) / 2;
      gazeY = (leftGazeY + rightGazeY) / 2;
      confidence = 0.8;
    } else {
      // Fallback method using eye landmark geometry
      const leftEyeAspect = this.calculateEyeAspectRatio(leftEye.landmarks);
      const rightEyeAspect = this.calculateEyeAspectRatio(rightEye.landmarks);

      // Estimate gaze based on eye shape deformation
      gazeX = this.estimateHorizontalGaze(
        leftEye.landmarks,
        rightEye.landmarks,
      );
      gazeY = this.estimateVerticalGaze(leftEye.landmarks, rightEye.landmarks);
      confidence = Math.min(leftEyeAspect, rightEyeAspect) * 0.6; // Lower confidence
    }

    return {
      x: Math.max(-1, Math.min(1, gazeX)), // Clamp to [-1, 1]
      y: Math.max(-1, Math.min(1, gazeY)), // Clamp to [-1, 1]
      confidence: Math.max(0, Math.min(1, confidence)), // Clamp to [0, 1]
    };
  }

  private calculateEyeAspectRatio(
    eyeLandmarks: Array<{ x: number; y: number; z: number }>,
  ): number {
    if (eyeLandmarks.length < 6) return 0;

    // Calculate vertical distances
    const v1 = Math.sqrt(
      Math.pow(eyeLandmarks[1].x - eyeLandmarks[5].x, 2) +
        Math.pow(eyeLandmarks[1].y - eyeLandmarks[5].y, 2),
    );
    const v2 = Math.sqrt(
      Math.pow(eyeLandmarks[2].x - eyeLandmarks[4].x, 2) +
        Math.pow(eyeLandmarks[2].y - eyeLandmarks[4].y, 2),
    );

    // Calculate horizontal distance
    const h = Math.sqrt(
      Math.pow(eyeLandmarks[0].x - eyeLandmarks[3].x, 2) +
        Math.pow(eyeLandmarks[0].y - eyeLandmarks[3].y, 2),
    );

    return (v1 + v2) / (2 * h);
  }

  private estimateHorizontalGaze(
    leftEyeLandmarks: Array<{ x: number; y: number; z: number }>,
    rightEyeLandmarks: Array<{ x: number; y: number; z: number }>,
  ): number {
    // Simplified horizontal gaze estimation based on eye corner positions
    const leftEyeInnerCorner = leftEyeLandmarks[0];
    const leftEyeOuterCorner = leftEyeLandmarks[3];
    const rightEyeInnerCorner = rightEyeLandmarks[0];
    const rightEyeOuterCorner = rightEyeLandmarks[3];

    const leftEyeWidth = Math.abs(leftEyeOuterCorner.x - leftEyeInnerCorner.x);
    const rightEyeWidth = Math.abs(
      rightEyeOuterCorner.x - rightEyeInnerCorner.x,
    );

    const asymmetry =
      (leftEyeWidth - rightEyeWidth) / (leftEyeWidth + rightEyeWidth);

    return asymmetry * 2; // Scale to [-1, 1] range
  }

  private estimateVerticalGaze(
    leftEyeLandmarks: Array<{ x: number; y: number; z: number }>,
    rightEyeLandmarks: Array<{ x: number; y: number; z: number }>,
  ): number {
    // Estimate vertical gaze based on eye opening
    const leftEyeHeight = this.calculateEyeHeight(leftEyeLandmarks);
    const rightEyeHeight = this.calculateEyeHeight(rightEyeLandmarks);

    const avgHeight = (leftEyeHeight + rightEyeHeight) / 2;

    // Normalize based on typical eye opening range
    return Math.max(-1, Math.min(1, (avgHeight - 0.1) / 0.1));
  }

  private calculateEyeHeight(
    eyeLandmarks: Array<{ x: number; y: number; z: number }>,
  ): number {
    if (eyeLandmarks.length < 6) return 0;

    const topY = Math.min(eyeLandmarks[1].y, eyeLandmarks[2].y);
    const bottomY = Math.max(eyeLandmarks[4].y, eyeLandmarks[5].y);

    return Math.abs(topY - bottomY);
  }

  private classifyGazeDirection(
    gazeVector: GazeVector,
  ): "center" | "left" | "right" | "up" | "down" {
    if (!this.isCalibrated) {
      return "center"; // Default to center during calibration
    }

    const baseGaze = this.baselineGaze || { x: 0, y: 0, confidence: 0 };
    const relativeX = gazeVector.x - baseGaze.x;
    const relativeY = gazeVector.y - baseGaze.y;

    const threshold = this.config.gazeThreshold;

    if (Math.abs(relativeX) > Math.abs(relativeY)) {
      if (relativeX > threshold) return "right";
      if (relativeX < -threshold) return "left";
    } else {
      if (relativeY > threshold) return "down";
      if (relativeY < -threshold) return "up";
    }

    return "center";
  }

  private updateGazeTracking(
    direction: "center" | "left" | "right" | "up" | "down",
  ): number {
    const now = Date.now();

    if (direction !== "center" && direction !== this.currentGazeDirection) {
      this.suspiciousGazeStart = now;
      this.currentGazeDirection = direction;
    } else if (direction === "center") {
      this.suspiciousGazeStart = 0;
      this.currentGazeDirection = "center";
    }

    return this.suspiciousGazeStart > 0 ? now - this.suspiciousGazeStart : 0;
  }

  private calibrate(): void {
    if (this.gazeHistory.length < this.config.calibrationFrames) return;

    // Calculate baseline gaze as average of recent stable gaze vectors
    const recentGazes = this.gazeHistory.slice(-this.config.calibrationFrames);

    this.baselineGaze = {
      x:
        recentGazes.reduce((sum, gaze) => sum + gaze.x, 0) / recentGazes.length,
      y:
        recentGazes.reduce((sum, gaze) => sum + gaze.y, 0) / recentGazes.length,
      confidence:
        recentGazes.reduce((sum, gaze) => sum + gaze.confidence, 0) /
        recentGazes.length,
    };

    this.isCalibrated = true;
  }

  isSuspiciousGaze(): boolean {
    return (
      this.suspiciousGazeStart > 0 &&
      Date.now() - this.suspiciousGazeStart > this.config.suspiciousGazeDuration
    );
  }

  reset(): void {
    this.gazeHistory = [];
    this.suspiciousGazeStart = 0;
    this.currentGazeDirection = "center";
    this.isCalibrated = false;
    this.baselineGaze = null;
  }
}
