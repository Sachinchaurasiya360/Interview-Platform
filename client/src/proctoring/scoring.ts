/**
 * Proctoring Scoring System
 * Manages suspicious behavior scoring and thresholds
 */

export interface ScoringConfig {
  threshold: number;
  decay: number; // How fast score decreases over time
  weights: {
    noFace: number;
    multipleFaces: number;
    lookingAway: number;
    excessiveMovement: number;
    suspiciousGaze: number;
    tabSwitch: number;
    poorLighting: number;
  };
}

export interface ScoreFactor {
  type: string;
  value: number;
  timestamp: number;
  decay?: number;
}

export class ScoringEngine {
  private config: ScoringConfig;
  private currentScore: number = 0;
  private factors: Map<string, ScoreFactor> = new Map();
  private lastUpdateTime: number = Date.now();

  constructor(config?: Partial<ScoringConfig>) {
    this.config = {
      threshold: 100,
      decay: 0.1, // Score decreases by 10% per minute
      weights: {
        noFace: 15,
        multipleFaces: 25,
        lookingAway: 8,
        excessiveMovement: 5,
        suspiciousGaze: 6,
        tabSwitch: 30,
        poorLighting: 3,
      },
      ...config,
    };
  }

  addScore(type: string, intensity: number = 1, customDecay?: number): void {
    const weight =
      this.config.weights[type as keyof typeof this.config.weights] || 5;
    const scoreValue = weight * intensity;

    const factor: ScoreFactor = {
      type,
      value: scoreValue,
      timestamp: Date.now(),
      decay: customDecay,
    };

    this.factors.set(`${type}_${Date.now()}`, factor);
    this.updateScore();
  }

  private updateScore(): void {
    const now = Date.now();
    const timeDelta = (now - this.lastUpdateTime) / 60000; // Minutes

    // Apply decay to existing factors
    for (const [key, factor] of this.factors) {
      const decay = factor.decay ?? this.config.decay;
      const ageMinutes = (now - factor.timestamp) / 60000;
      const decayFactor = Math.exp(-decay * ageMinutes);

      factor.value *= decayFactor;

      // Remove factors that have decayed to near zero
      if (factor.value < 0.1) {
        this.factors.delete(key);
      }
    }

    // Calculate current score
    this.currentScore = Array.from(this.factors.values()).reduce(
      (sum, factor) => sum + factor.value,
      0,
    );

    this.lastUpdateTime = now;
  }

  getCurrentScore(): number {
    this.updateScore();
    return Math.round(this.currentScore);
  }

  getThreshold(): number {
    return this.config.threshold;
  }

  isThresholdExceeded(): boolean {
    return this.getCurrentScore() >= this.config.threshold;
  }

  getScoreBreakdown(): Record<string, number> {
    this.updateScore();

    const breakdown: Record<string, number> = {};

    for (const factor of this.factors.values()) {
      if (!breakdown[factor.type]) {
        breakdown[factor.type] = 0;
      }
      breakdown[factor.type] += factor.value;
    }

    return breakdown;
  }

  reset(): void {
    this.currentScore = 0;
    this.factors.clear();
    this.lastUpdateTime = Date.now();
  }

  updateConfig(newConfig: Partial<ScoringConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}
