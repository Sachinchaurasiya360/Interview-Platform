/**
 * Lighting Detection Module
 * Handles lighting quality assessment and warnings
 */

import { LightingData } from "../events";

export interface LightingDetectorConfig {
  minBrightness: number; // Minimum acceptable brightness (0-255)
  maxBrightness: number; // Maximum acceptable brightness (0-255)
  analysisRegionSize: number; // Size of face region to analyze (0-1)
  sampleRate: number; // How often to sample lighting (milliseconds)
  stabilityThreshold: number; // Brightness variation threshold
}

export interface LightingMetrics {
  averageBrightness: number;
  contrast: number;
  uniformity: number;
  quality: "poor" | "acceptable" | "good";
  issues: string[];
}

export class LightingDetector {
  private config: LightingDetectorConfig;
  private lastSampleTime: number = 0;
  private brightnessHistory: number[] = [];
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;

  constructor(config?: Partial<LightingDetectorConfig>) {
    this.config = {
      minBrightness: 80,
      maxBrightness: 220,
      analysisRegionSize: 0.6, // Analyze 60% of the center region
      sampleRate: 1000, // Sample every second
      stabilityThreshold: 30,
      ...config,
    };

    // Create canvas for image analysis
    this.canvas = document.createElement("canvas");
    this.context = this.canvas.getContext("2d")!;
  }

  detectLighting(
    videoElement: HTMLVideoElement,
    faceRegion?: { x: number; y: number; width: number; height: number },
  ): LightingData | null {
    const now = Date.now();

    // Rate limiting
    if (now - this.lastSampleTime < this.config.sampleRate) {
      return null;
    }

    this.lastSampleTime = now;

    // Setup canvas to match video dimensions
    this.canvas.width = videoElement.videoWidth || videoElement.width;
    this.canvas.height = videoElement.videoHeight || videoElement.height;

    if (this.canvas.width === 0 || this.canvas.height === 0) {
      return null;
    }

    try {
      // Draw video frame to canvas
      this.context.drawImage(
        videoElement,
        0,
        0,
        this.canvas.width,
        this.canvas.height,
      );

      // Determine analysis region
      const analysisRegion = this.getAnalysisRegion(faceRegion);
      const metrics = this.analyzeLighting(analysisRegion);

      // Update brightness history
      this.brightnessHistory.push(metrics.averageBrightness);
      if (this.brightnessHistory.length > 10) {
        this.brightnessHistory.shift();
      }

      return {
        brightness: metrics.averageBrightness,
        quality: metrics.quality,
      };
    } catch (error) {
      console.error("Error analyzing lighting:", error);
      return null;
    }
  }

  private getAnalysisRegion(faceRegion?: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): { x: number; y: number; width: number; height: number } {
    if (faceRegion) {
      // Expand face region slightly for context
      const expansion = 0.2;
      return {
        x: Math.max(0, faceRegion.x - (faceRegion.width * expansion) / 2),
        y: Math.max(0, faceRegion.y - (faceRegion.height * expansion) / 2),
        width: Math.min(this.canvas.width, faceRegion.width * (1 + expansion)),
        height: Math.min(
          this.canvas.height,
          faceRegion.height * (1 + expansion),
        ),
      };
    }

    // Use center region if no face region provided
    const size = this.config.analysisRegionSize;
    const width = this.canvas.width * size;
    const height = this.canvas.height * size;

    return {
      x: (this.canvas.width - width) / 2,
      y: (this.canvas.height - height) / 2,
      width,
      height,
    };
  }

  private analyzeLighting(region: {
    x: number;
    y: number;
    width: number;
    height: number;
  }): LightingMetrics {
    const imageData = this.context.getImageData(
      region.x,
      region.y,
      region.width,
      region.height,
    );
    const data = imageData.data;

    const pixels = data.length / 4; // RGBA
    let totalBrightness = 0;
    let brightnessValues: number[] = [];

    // Calculate brightness for each pixel
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Calculate luminance using standard formula
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      brightnessValues.push(brightness);
      totalBrightness += brightness;
    }

    const averageBrightness = totalBrightness / pixels;

    // Calculate contrast (standard deviation of brightness)
    const variance =
      brightnessValues.reduce((sum, brightness) => {
        return sum + Math.pow(brightness - averageBrightness, 2);
      }, 0) / pixels;
    const contrast = Math.sqrt(variance);

    // Calculate uniformity (inverse of coefficient of variation)
    const uniformity =
      averageBrightness > 0 ? 1 - contrast / averageBrightness : 0;

    const quality = this.assessLightingQuality(
      averageBrightness,
      contrast,
      uniformity,
    );
    const issues = this.identifyLightingIssues(
      averageBrightness,
      contrast,
      uniformity,
    );

    return {
      averageBrightness,
      contrast,
      uniformity,
      quality,
      issues,
    };
  }

  private assessLightingQuality(
    brightness: number,
    contrast: number,
    uniformity: number,
  ): "poor" | "acceptable" | "good" {
    let score = 0;

    // Brightness scoring
    if (
      brightness >= this.config.minBrightness &&
      brightness <= this.config.maxBrightness
    ) {
      score += 40;
    } else if (
      brightness >= this.config.minBrightness * 0.8 &&
      brightness <= this.config.maxBrightness * 1.2
    ) {
      score += 25;
    }

    // Contrast scoring (moderate contrast is good)
    const idealContrast = 50;
    const contrastDiff = Math.abs(contrast - idealContrast);
    if (contrastDiff < 20) {
      score += 30;
    } else if (contrastDiff < 40) {
      score += 15;
    }

    // Uniformity scoring
    if (uniformity > 0.7) {
      score += 30;
    } else if (uniformity > 0.5) {
      score += 15;
    }

    if (score >= 80) return "good";
    if (score >= 50) return "acceptable";
    return "poor";
  }

  private identifyLightingIssues(
    brightness: number,
    contrast: number,
    uniformity: number,
  ): string[] {
    const issues: string[] = [];

    if (brightness < this.config.minBrightness) {
      issues.push("too_dark");
    } else if (brightness > this.config.maxBrightness) {
      issues.push("too_bright");
    }

    if (contrast < 20) {
      issues.push("low_contrast");
    } else if (contrast > 80) {
      issues.push("high_contrast");
    }

    if (uniformity < 0.5) {
      issues.push("uneven_lighting");
    }

    // Check for lighting instability
    if (this.brightnessHistory.length >= 3) {
      const recent = this.brightnessHistory.slice(-3);
      const maxVariation = Math.max(...recent) - Math.min(...recent);
      if (maxVariation > this.config.stabilityThreshold) {
        issues.push("unstable_lighting");
      }
    }

    return issues;
  }

  isPoorLighting(): boolean {
    if (this.brightnessHistory.length === 0) return false;

    const recent = this.brightnessHistory[this.brightnessHistory.length - 1];
    return (
      recent < this.config.minBrightness || recent > this.config.maxBrightness
    );
  }

  getLightingStability(): number {
    if (this.brightnessHistory.length < 2) return 1;

    const max = Math.max(...this.brightnessHistory);
    const min = Math.min(...this.brightnessHistory);
    const variation = max - min;

    return Math.max(0, 1 - variation / this.config.stabilityThreshold);
  }

  getBrightnessHistory(): number[] {
    return [...this.brightnessHistory];
  }

  reset(): void {
    this.brightnessHistory = [];
    this.lastSampleTime = 0;
  }

  destroy(): void {
    // Clean up canvas
    if (this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }
}
