/**
 * Proctoring Event System
 * Defines event types and interfaces for the proctoring engine
 */

export interface ProctoringEvent {
  type: string;
  timestamp: number;
  severity: "low" | "medium" | "high";
  data?: any;
  description: string;
}

export type ProctoringEventType =
  | "no_face_detected"
  | "multiple_faces_detected"
  | "looking_away"
  | "excessive_movement"
  | "suspicious_gaze"
  | "tab_switched"
  | "window_blur"
  | "poor_lighting"
  | "suspicious_behavior_threshold"
  | "face_detection_error"
  | "engine_started"
  | "engine_stopped";

export interface FaceDetectionData {
  faceCount: number;
  confidence: number;
}

export interface HeadPoseData {
  yaw: number;
  pitch: number;
  roll: number;
  lookingAway: boolean;
  duration: number;
}

export interface MovementData {
  displacement: number;
  velocity: number;
  frequency: number;
}

export interface GazeData {
  direction: "center" | "left" | "right" | "up" | "down";
  confidence: number;
  duration: number;
}

export interface LightingData {
  brightness: number;
  quality: "poor" | "acceptable" | "good";
}

export interface ScoringData {
  currentScore: number;
  threshold: number;
  factors: Record<string, number>;
}

export type EventCallback = (event: ProctoringEvent) => void;

export class EventEmitter {
  private listeners: Map<ProctoringEventType, EventCallback[]> = new Map();

  on(eventType: ProctoringEventType, callback: EventCallback): void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType)!.push(callback);
  }

  off(eventType: ProctoringEventType, callback: EventCallback): void {
    const callbacks = this.listeners.get(eventType);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(
    eventType: ProctoringEventType,
    event: Omit<ProctoringEvent, "type" | "timestamp">,
  ): void {
    const callbacks = this.listeners.get(eventType);
    if (callbacks) {
      const fullEvent: ProctoringEvent = {
        type: eventType,
        timestamp: Date.now(),
        ...event,
      };

      callbacks.forEach((callback) => {
        try {
          callback(fullEvent);
        } catch (error) {
          console.error("Error in proctoring event callback:", error);
        }
      });
    }
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }
}
