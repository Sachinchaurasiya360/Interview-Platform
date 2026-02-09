/**
 * Face Detection Module
 * Handles face presence, count, and head pose detection using MediaPipe
 */

import { FaceMesh } from "@mediapipe/face_mesh";
import { FaceDetectionData, HeadPoseData } from "../events";

export interface FaceDetectorConfig {
  maxFaces: number;
  minDetectionConfidence: number;
  minTrackingConfidence: number;
  lookAwayThreshold: number; // degrees
  lookAwayDurationThreshold: number; // milliseconds
}

export interface FaceKeypoints {
  noseTip: { x: number; y: number; z: number };
  leftEye: { x: number; y: number; z: number };
  rightEye: { x: number; y: number; z: number };
  leftEar: { x: number; y: number; z: number };
  rightEar: { x: number; y: number; z: number };
  mouth: { x: number; y: number; z: number };
}

export class FaceDetector {
  private faceMesh: FaceMesh | null = null;
  private config: FaceDetectorConfig;
  private isInitialized: boolean = false;

  private lastDetectionTime: number = 0;
  private consecutiveLookAwayStart: number = 0;
  private isLookingAway: boolean = false;
  private multipleFacesStart: number = 0;

  // Face landmarks indices for key points
  private readonly NOSE_TIP = 1;
  private readonly LEFT_EYE = 33;
  private readonly RIGHT_EYE = 263;
  private readonly LEFT_EAR = 234;
  private readonly RIGHT_EAR = 454;
  private readonly MOUTH = 13;

  constructor(config?: Partial<FaceDetectorConfig>) {
    this.config = {
      maxFaces: 2,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5,
      lookAwayThreshold: 30, // degrees
      lookAwayDurationThreshold: 3000, // 3 seconds
      ...config,
    };

    this.initializeMediaPipe();
  }

  private async initializeMediaPipe(): Promise<void> {
    try {
      this.faceMesh = new FaceMesh({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });

      this.faceMesh.setOptions({
        maxNumFaces: this.config.maxFaces,
        refineLandmarks: true,
        minDetectionConfidence: this.config.minDetectionConfidence,
        minTrackingConfidence: this.config.minTrackingConfidence,
      });

      this.isInitialized = true;
    } catch (error) {
      console.error("Failed to initialize MediaPipe Face Mesh:", error);
      throw error;
    }
  }

  async detectFaces(
    imageElement: HTMLVideoElement | HTMLCanvasElement,
  ): Promise<{
    faceData: FaceDetectionData;
    headPoseData: HeadPoseData | null;
  }> {
    if (!this.isInitialized || !this.faceMesh) {
      throw new Error("Face detector not initialized");
    }

    return new Promise((resolve, reject) => {
      try {
        this.faceMesh!.onResults((results) => {
          const faceCount = results.multiFaceLandmarks?.length || 0;
          const now = Date.now();

          const faceData: FaceDetectionData = {
            faceCount,
            confidence: faceCount > 0 ? 0.9 : 0, // MediaPipe doesn't provide direct confidence
          };

          let headPoseData: HeadPoseData | null = null;

          if (faceCount === 1 && results.multiFaceLandmarks) {
            headPoseData = this.calculateHeadPose(
              results.multiFaceLandmarks[0],
            );

            // Track looking away duration
            if (headPoseData.lookingAway) {
              if (!this.isLookingAway) {
                this.consecutiveLookAwayStart = now;
                this.isLookingAway = true;
              }
            } else {
              if (this.isLookingAway) {
                this.isLookingAway = false;
                this.consecutiveLookAwayStart = 0;
              }
            }

            if (this.isLookingAway) {
              headPoseData.duration = now - this.consecutiveLookAwayStart;
            }
          }

          // Track multiple faces duration
          if (faceCount > 1) {
            if (this.multipleFacesStart === 0) {
              this.multipleFacesStart = now;
            }
          } else {
            this.multipleFacesStart = 0;
          }

          this.lastDetectionTime = now;
          resolve({ faceData, headPoseData });
        });

        this.faceMesh!.send({ image: imageElement });
      } catch (error) {
        reject(error);
      }
    });
  }

  private calculateHeadPose(landmarks: any[]): HeadPoseData {
    // Extract key facial landmarks
    const noseTip = landmarks[this.NOSE_TIP];
    const leftEye = landmarks[this.LEFT_EYE];
    const rightEye = landmarks[this.RIGHT_EYE];
    const leftEar = landmarks[this.LEFT_EAR];
    const rightEar = landmarks[this.RIGHT_EAR];

    // Calculate face center
    const faceCenter = {
      x: (leftEye.x + rightEye.x) / 2,
      y: (leftEye.y + rightEye.y) / 2,
      z: (leftEye.z + rightEye.z) / 2,
    };

    // Calculate head pose angles
    const yaw = this.calculateYaw(noseTip, faceCenter, leftEar, rightEar);
    const pitch = this.calculatePitch(noseTip, faceCenter, leftEye, rightEye);
    const roll = this.calculateRoll(leftEye, rightEye);

    const lookingAway =
      Math.abs(yaw) > this.config.lookAwayThreshold ||
      Math.abs(pitch) > this.config.lookAwayThreshold;

    return {
      yaw,
      pitch,
      roll,
      lookingAway,
      duration: this.isLookingAway
        ? Date.now() - this.consecutiveLookAwayStart
        : 0,
    };
  }

  private calculateYaw(
    noseTip: any,
    faceCenter: any,
    leftEar: any,
    rightEar: any,
  ): number {
    // Simplified yaw calculation based on nose position relative to ear positions
    const earMidpoint = {
      x: (leftEar.x + rightEar.x) / 2,
      y: (leftEar.y + rightEar.y) / 2,
    };

    const noseToEarDistance = noseTip.x - earMidpoint.x;
    const earWidth = Math.abs(rightEar.x - leftEar.x);

    // Convert to degrees (rough approximation)
    const yawRatio = noseToEarDistance / earWidth;
    return Math.atan(yawRatio) * (180 / Math.PI);
  }

  private calculatePitch(
    noseTip: any,
    faceCenter: any,
    leftEye: any,
    rightEye: any,
  ): number {
    // Simplified pitch calculation based on nose position relative to eyes
    const eyeLevel = (leftEye.y + rightEye.y) / 2;
    const noseToEyeDistance = noseTip.y - eyeLevel;
    const faceHeight = Math.abs(noseTip.y - eyeLevel) * 3; // Rough face height estimate

    // Convert to degrees (rough approximation)
    const pitchRatio = noseToEyeDistance / faceHeight;
    return Math.atan(pitchRatio) * (180 / Math.PI);
  }

  private calculateRoll(leftEye: any, rightEye: any): number {
    // Calculate roll based on eye level
    const deltaY = rightEye.y - leftEye.y;
    const deltaX = rightEye.x - leftEye.x;

    return Math.atan2(deltaY, deltaX) * (180 / Math.PI);
  }

  getMultipleFacesDuration(): number {
    return this.multipleFacesStart > 0
      ? Date.now() - this.multipleFacesStart
      : 0;
  }

  getLookAwayDuration(): number {
    return this.isLookingAway ? Date.now() - this.consecutiveLookAwayStart : 0;
  }

  destroy(): void {
    if (this.faceMesh) {
      this.faceMesh.close();
      this.faceMesh = null;
    }
    this.isInitialized = false;
  }
}
