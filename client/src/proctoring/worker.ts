/**
 * Proctoring Web Worker
 * Handles heavy computational tasks off the main thread
 */

interface WorkerMessage {
  id: string;
  type: string;
  data: any;
}

interface WorkerResponse {
  id: string;
  success: boolean;
  result?: any;
  error?: string;
}

// Worker message handlers
const messageHandlers: Record<string, (data: any) => any> = {
  // Face landmark processing
  processFaceLandmarks: (data: { landmarks: any[] }) => {
    try {
      // Process heavy face landmark calculations here
      const { landmarks } = data;

      // Example: Calculate face center
      const center = calculateFaceCenter(landmarks);

      // Example: Calculate face bounding box
      const boundingBox = calculateBoundingBox(landmarks);

      return {
        center,
        boundingBox,
        landmarkCount: landmarks.length,
      };
    } catch (error) {
      throw new Error(`Face landmark processing failed: ${error.message}`);
    }
  },

  // Motion analysis
  analyzeMotion: (data: { positions: any[]; windowSize: number }) => {
    try {
      const { positions, windowSize = 10 } = data;

      if (positions.length < 2) {
        return { displacement: 0, velocity: 0, frequency: 0 };
      }

      // Calculate total displacement
      let totalDisplacement = 0;
      let velocities: number[] = [];

      for (let i = 1; i < positions.length && i < windowSize; i++) {
        const prev = positions[i - 1];
        const curr = positions[i];

        const distance = Math.sqrt(
          Math.pow(curr.x - prev.x, 2) + Math.pow(curr.y - prev.y, 2),
        );

        totalDisplacement += distance;

        const timeDelta = (curr.timestamp - prev.timestamp) / 1000;
        velocities.push(timeDelta > 0 ? distance / timeDelta : 0);
      }

      const averageVelocity =
        velocities.reduce((sum, v) => sum + v, 0) / velocities.length;

      // Calculate movement frequency
      let directionChanges = 0;
      for (let i = 2; i < Math.min(positions.length, windowSize); i++) {
        const vec1 = {
          x: positions[i - 1].x - positions[i - 2].x,
          y: positions[i - 1].y - positions[i - 2].y,
        };
        const vec2 = {
          x: positions[i].x - positions[i - 1].x,
          y: positions[i].y - positions[i - 1].y,
        };

        if (vec1.x * vec2.x + vec1.y * vec2.y < 0) {
          directionChanges++;
        }
      }

      const timeSpan =
        positions.length > 1
          ? (positions[positions.length - 1].timestamp -
              positions[0].timestamp) /
            1000
          : 1;

      const frequency = timeSpan > 0 ? directionChanges / timeSpan : 0;

      return {
        displacement: totalDisplacement,
        velocity: averageVelocity,
        frequency,
      };
    } catch (error) {
      throw new Error(`Motion analysis failed: ${error.message}`);
    }
  },

  // Gaze vector calculation
  calculateGazeVector: (data: { leftEye: any; rightEye: any }) => {
    try {
      const { leftEye, rightEye } = data;

      // Simplified gaze calculation
      let gazeX = 0;
      let gazeY = 0;

      if (leftEye.iris && rightEye.iris) {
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
      }

      return {
        x: Math.max(-1, Math.min(1, gazeX)),
        y: Math.max(-1, Math.min(1, gazeY)),
        confidence: 0.8,
      };
    } catch (error) {
      throw new Error(`Gaze calculation failed: ${error.message}`);
    }
  },

  // Image brightness analysis
  analyzeBrightness: (data: { imageData: ImageData }) => {
    try {
      const { imageData } = data;
      const { data: pixels } = imageData;

      let totalBrightness = 0;
      let brightnessValues: number[] = [];
      const pixelCount = pixels.length / 4;

      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];

        const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
        brightnessValues.push(brightness);
        totalBrightness += brightness;
      }

      const averageBrightness = totalBrightness / pixelCount;

      // Calculate standard deviation
      const variance =
        brightnessValues.reduce((sum, brightness) => {
          return sum + Math.pow(brightness - averageBrightness, 2);
        }, 0) / pixelCount;

      const standardDeviation = Math.sqrt(variance);

      return {
        averageBrightness,
        contrast: standardDeviation,
        uniformity:
          averageBrightness > 0 ? 1 - standardDeviation / averageBrightness : 0,
      };
    } catch (error) {
      throw new Error(`Brightness analysis failed: ${error.message}`);
    }
  },
};

// Helper functions
function calculateFaceCenter(
  landmarks: Array<{ x: number; y: number; z: number }>,
): { x: number; y: number } {
  if (landmarks.length === 0) return { x: 0, y: 0 };

  const centerX =
    landmarks.reduce((sum, landmark) => sum + landmark.x, 0) / landmarks.length;
  const centerY =
    landmarks.reduce((sum, landmark) => sum + landmark.y, 0) / landmarks.length;

  return { x: centerX, y: centerY };
}

function calculateBoundingBox(
  landmarks: Array<{ x: number; y: number; z: number }>,
): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (landmarks.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const xCoords = landmarks.map((l) => l.x);
  const yCoords = landmarks.map((l) => l.y);

  const minX = Math.min(...xCoords);
  const maxX = Math.max(...xCoords);
  const minY = Math.min(...yCoords);
  const maxY = Math.max(...yCoords);

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

// Message listener
self.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
  const { id, type, data } = event.data;

  try {
    const handler = messageHandlers[type];
    if (!handler) {
      throw new Error(`Unknown message type: ${type}`);
    }

    const result = handler(data);

    const response: WorkerResponse = {
      id,
      success: true,
      result,
    };

    self.postMessage(response);
  } catch (error) {
    const response: WorkerResponse = {
      id,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };

    self.postMessage(response);
  }
});

// Export types for TypeScript
export type { WorkerMessage, WorkerResponse };
