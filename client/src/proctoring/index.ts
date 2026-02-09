/**
 * Proctoring Module Export Index
 * Main entry point for the proctoring system
 */

// Main engine
export { ProctoringEngine } from "./ProctoringEngine";
export type { ProctoringConfig, ProctoringStats } from "./ProctoringEngine";

// Event system
export { EventEmitter } from "./events";
export type {
  ProctoringEvent,
  ProctoringEventType,
  EventCallback,
  FaceDetectionData,
  HeadPoseData,
  MovementData,
  GazeData,
  LightingData,
  ScoringData,
} from "./events";

// Scoring system
export { ScoringEngine } from "./scoring";
export type { ScoringConfig, ScoreFactor } from "./scoring";

// Detectors (for advanced usage)
export { FaceDetector } from "./detectors/face";
export { GazeDetector } from "./detectors/gaze";
export { MotionDetector } from "./detectors/motion";
export { LightingDetector } from "./detectors/light";

// Detector configurations
export type { FaceDetectorConfig, FaceKeypoints } from "./detectors/face";
export type {
  GazeDetectorConfig,
  EyeRegion,
  GazeVector,
} from "./detectors/gaze";
export type {
  MotionDetectorConfig,
  FacePosition,
  MovementMetrics,
} from "./detectors/motion";
export type {
  LightingDetectorConfig,
  LightingMetrics,
} from "./detectors/light";
