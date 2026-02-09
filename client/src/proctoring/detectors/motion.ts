/**
 * Motion Detection Module
 * Handles face movement and stability tracking
 */

import { MovementData } from "../events";

export interface MotionDetectorConfig {
  stabilityThreshold: number; // Maximum allowed movement in pixels
  movementWindowSize: number; // Number of frames to analyze
  velocityThreshold: number; // Pixels per frame threshold
  frequencyThreshold: number; // Movements per second threshold
}

export interface FacePosition {
  x: number;
  y: number;
  timestamp: number;
  confidence: number;
}

export interface MovementMetrics {
  displacement: number;
  velocity: number;
  acceleration: number;
  frequency: number;
  isStable: boolean;
}

export class MotionDetector {
  private config: MotionDetectorConfig;
  private positionHistory: FacePosition[] = [];
  private movementEvents: number[] = [];
  private lastPosition: FacePosition | null = null;
  private movementStartTime: number = 0;

  constructor(config?: Partial<MotionDetectorConfig>) {
    this.config = {
      stabilityThreshold: 10, // pixels
      movementWindowSize: 30, // frames
      velocityThreshold: 5, // pixels per frame
      frequencyThreshold: 2, // movements per second
      ...config,
    };
  }

  detectMotion(
    faceLandmarks: Array<{ x: number; y: number; z: number }>,
  ): MovementData {
    const currentPosition = this.calculateFaceCenter(faceLandmarks);
    const now = Date.now();

    const facePosition: FacePosition = {
      x: currentPosition.x,
      y: currentPosition.y,
      timestamp: now,
      confidence: 1.0, // Assume high confidence if landmarks are detected
    };

    this.positionHistory.push(facePosition);

    // Maintain sliding window
    if (this.positionHistory.length > this.config.movementWindowSize) {
      this.positionHistory.shift();
    }

    const metrics = this.calculateMovementMetrics();

    // Update movement tracking
    this.updateMovementTracking(metrics);

    return {
      displacement: metrics.displacement,
      velocity: metrics.velocity,
      frequency: metrics.frequency,
    };
  }

  private calculateFaceCenter(
    landmarks: Array<{ x: number; y: number; z: number }>,
  ): { x: number; y: number } {
    if (landmarks.length === 0) {
      return { x: 0, y: 0 };
    }

    // Calculate center of mass of all face landmarks
    const centerX =
      landmarks.reduce((sum, landmark) => sum + landmark.x, 0) /
      landmarks.length;
    const centerY =
      landmarks.reduce((sum, landmark) => sum + landmark.y, 0) /
      landmarks.length;

    return { x: centerX, y: centerY };
  }

  private calculateMovementMetrics(): MovementMetrics {
    if (this.positionHistory.length < 2) {
      return {
        displacement: 0,
        velocity: 0,
        acceleration: 0,
        frequency: 0,
        isStable: true,
      };
    }

    const positions = this.positionHistory;
    const latest = positions[positions.length - 1];
    const oldest = positions[0];

    // Calculate total displacement over the window
    let totalDisplacement = 0;
    let velocities: number[] = [];

    for (let i = 1; i < positions.length; i++) {
      const prev = positions[i - 1];
      const curr = positions[i];

      const distance = Math.sqrt(
        Math.pow(curr.x - prev.x, 2) + Math.pow(curr.y - prev.y, 2),
      );

      totalDisplacement += distance;

      const timeDelta = (curr.timestamp - prev.timestamp) / 1000; // seconds
      const velocity = timeDelta > 0 ? distance / timeDelta : 0;
      velocities.push(velocity);
    }

    // Calculate average velocity
    const averageVelocity =
      velocities.length > 0
        ? velocities.reduce((sum, v) => sum + v, 0) / velocities.length
        : 0;

    // Calculate acceleration (change in velocity)
    let acceleration = 0;
    if (velocities.length >= 2) {
      const recentVelocities = velocities.slice(-5); // Last 5 frames
      const velocityChange =
        recentVelocities[recentVelocities.length - 1] - recentVelocities[0];
      const timeSpan =
        (latest.timestamp - positions[positions.length - 5]?.timestamp ||
          latest.timestamp) / 1000;
      acceleration = timeSpan > 0 ? velocityChange / timeSpan : 0;
    }

    // Calculate movement frequency
    const frequency = this.calculateMovementFrequency();

    // Determine stability
    const isStable =
      totalDisplacement < this.config.stabilityThreshold &&
      averageVelocity < this.config.velocityThreshold &&
      frequency < this.config.frequencyThreshold;

    return {
      displacement: totalDisplacement,
      velocity: averageVelocity,
      acceleration,
      frequency,
      isStable,
    };
  }

  private calculateMovementFrequency(): number {
    if (this.positionHistory.length < 3) return 0;

    const recentPositions = this.positionHistory.slice(-10); // Last 10 positions
    let directionChanges = 0;

    for (let i = 2; i < recentPositions.length; i++) {
      const prev2 = recentPositions[i - 2];
      const prev1 = recentPositions[i - 1];
      const curr = recentPositions[i];

      // Calculate movement vectors
      const vec1 = {
        x: prev1.x - prev2.x,
        y: prev1.y - prev2.y,
      };

      const vec2 = {
        x: curr.x - prev1.x,
        y: curr.y - prev1.y,
      };

      // Check for direction change (dot product sign change)
      const dotProduct = vec1.x * vec2.x + vec1.y * vec2.y;
      if (dotProduct < 0) {
        directionChanges++;
      }
    }

    // Convert to frequency (changes per second)
    const timeSpan =
      recentPositions.length > 1
        ? (recentPositions[recentPositions.length - 1].timestamp -
            recentPositions[0].timestamp) /
          1000
        : 1;

    return timeSpan > 0 ? directionChanges / timeSpan : 0;
  }

  private updateMovementTracking(metrics: MovementMetrics): void {
    const now = Date.now();

    if (!metrics.isStable) {
      if (this.movementStartTime === 0) {
        this.movementStartTime = now;
      }

      // Record movement event
      this.movementEvents.push(now);
    } else {
      this.movementStartTime = 0;
    }

    // Clean old movement events (older than 10 seconds)
    const cutoff = now - 10000;
    this.movementEvents = this.movementEvents.filter(
      (timestamp) => timestamp > cutoff,
    );
  }

  isExcessiveMovement(): boolean {
    const metrics = this.calculateMovementMetrics();
    return (
      !metrics.isStable &&
      (metrics.displacement > this.config.stabilityThreshold * 2 ||
        metrics.velocity > this.config.velocityThreshold * 2 ||
        metrics.frequency > this.config.frequencyThreshold * 1.5)
    );
  }

  getMovementDuration(): number {
    return this.movementStartTime > 0 ? Date.now() - this.movementStartTime : 0;
  }

  getMovementFrequency(): number {
    const now = Date.now();
    const recentEvents = this.movementEvents.filter(
      (timestamp) => timestamp > now - 5000,
    ); // Last 5 seconds
    return recentEvents.length / 5; // Events per second
  }

  getCurrentPosition(): FacePosition | null {
    return this.positionHistory.length > 0
      ? this.positionHistory[this.positionHistory.length - 1]
      : null;
  }

  getStabilityScore(): number {
    const metrics = this.calculateMovementMetrics();

    // Calculate a stability score from 0 (unstable) to 1 (very stable)
    const displacementScore = Math.max(
      0,
      1 - metrics.displacement / (this.config.stabilityThreshold * 2),
    );
    const velocityScore = Math.max(
      0,
      1 - metrics.velocity / (this.config.velocityThreshold * 2),
    );
    const frequencyScore = Math.max(
      0,
      1 - metrics.frequency / (this.config.frequencyThreshold * 2),
    );

    return (displacementScore + velocityScore + frequencyScore) / 3;
  }

  reset(): void {
    this.positionHistory = [];
    this.movementEvents = [];
    this.lastPosition = null;
    this.movementStartTime = 0;
  }
}
