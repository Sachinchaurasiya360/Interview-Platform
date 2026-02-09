# Proctoring Module

A complete client-side proctoring system built with TypeScript and MediaPipe for real-time interview monitoring.

## Features

✅ **Face Detection & Tracking**

- Detects face presence (warns if 0 or multiple faces)
- Head pose estimation (yaw, pitch, roll)
- Looking away detection with duration tracking

✅ **Eye Gaze Tracking**

- Real-time gaze direction estimation
- Suspicious gaze pattern detection
- Adaptive calibration system

✅ **Movement Analysis**

- Face center displacement tracking
- Velocity and acceleration calculation
- Excessive movement detection

✅ **Lighting Analysis**

- Brightness level monitoring
- Contrast and uniformity assessment
- Poor lighting warnings

✅ **Tab/Window Monitoring**

- Tab switching detection
- Window focus loss tracking
- Visibility change monitoring

✅ **Behavioral Scoring**

- Real-time suspicious behavior scoring
- Configurable thresholds
- Score decay over time

## Architecture

```
/proctoring/
├── ProctoringEngine.ts      # Main orchestrator
├── events.ts                # Event system & types
├── scoring.ts               # Behavioral scoring engine
├── worker.ts                # WebWorker for heavy calculations
├── detectors/
│   ├── face.ts              # Face detection & head pose
│   ├── gaze.ts              # Eye gaze tracking
│   ├── motion.ts            # Movement analysis
│   └── light.ts             # Lighting assessment
├── example.ts               # Integration examples
└── index.ts                 # Main exports
```

## Quick Start

### 1. Install Dependencies

```bash
npm install @mediapipe/face_mesh @mediapipe/face_detection @mediapipe/camera_utils @mediapipe/drawing_utils
```

### 2. Basic Integration

```typescript
import { ProctoringEngine } from "./proctoring";

// Create engine instance
const engine = new ProctoringEngine({
  enableFaceDetection: true,
  enableGazeTracking: true,
  enableMotionDetection: true,
  frameRate: 10,
  scoringThreshold: 100,
});

// Listen for events
engine.on("no_face_detected", (event) => {
  console.warn("No face visible!");
});

engine.on("tab_switched", (event) => {
  console.error("User switched tabs!");
});

engine.on("suspicious_behavior_threshold", (event) => {
  console.error("Suspicious behavior detected!", event.data);
});

// Start monitoring with existing webcam stream
await engine.start(mediaStream);

// Get current score
const score = engine.getScore(); // 0-100+

// Get detailed stats
const stats = engine.getStats();

// Stop when done
engine.stop();
```

### 3. React Hook Integration

```typescript
import { useProctoringMonitor } from './proctoring/example';

function InterviewComponent() {
  const proctoring = useProctoringMonitor();

  useEffect(() => {
    if (webcamStream && isInterviewActive) {
      proctoring.startMonitoring(webcamStream);
    }

    return () => proctoring.stopMonitoring();
  }, [webcamStream, isInterviewActive]);

  const score = proctoring.getScore();
  const stats = proctoring.getStats();

  return (
    <div>
      <p>Suspicion Score: {score}/100</p>
      {/* Your existing interview UI */}
    </div>
  );
}
```

## Configuration

```typescript
interface ProctoringConfig {
  enableFaceDetection: boolean; // Face presence & pose tracking
  enableGazeTracking: boolean; // Eye gaze estimation
  enableMotionDetection: boolean; // Movement analysis
  enableLightingAnalysis: boolean; // Lighting quality
  enableTabSwitchDetection: boolean; // Tab/window monitoring
  frameRate: number; // Analysis FPS (10-30)
  scoringThreshold: number; // Alert threshold (100)
}
```

## Events

| Event                           | Severity | Description                   |
| ------------------------------- | -------- | ----------------------------- |
| `no_face_detected`              | medium   | No face visible in frame      |
| `multiple_faces_detected`       | high     | Multiple people detected      |
| `looking_away`                  | medium   | Looking away for >2 seconds   |
| `excessive_movement`            | low      | Too much head movement        |
| `suspicious_gaze`               | medium   | Unusual eye movement patterns |
| `tab_switched`                  | high     | Switched to another tab       |
| `window_blur`                   | medium   | Browser window lost focus     |
| `poor_lighting`                 | low      | Bad lighting conditions       |
| `suspicious_behavior_threshold` | high     | Score exceeded threshold      |

## Performance

- **Frame Rate**: Configurable 5-30 FPS (default: 10 FPS)
- **CPU Usage**: ~5-15% on modern devices at 10 FPS
- **Memory**: ~50-100MB for MediaPipe models
- **WebWorker**: Heavy calculations offloaded from main thread
- **Non-blocking**: Uses requestAnimationFrame, doesn't block UI

## Browser Compatibility

- ✅ Chrome 90+
- ✅ Firefox 85+
- ✅ Safari 14+
- ✅ Edge 90+
- ❌ IE (not supported)

## Privacy & Security

- **Client-side only**: All processing happens in browser
- **No data transmission**: Nothing sent to external servers
- **Local analysis**: Uses local MediaPipe models
- **No storage**: No persistent data storage
- **Stream access**: Only processes existing webcam stream

## Integration Guidelines

### ✅ DO:

- Use existing webcam stream from your app
- Listen to events and integrate with your UI system
- Configure thresholds based on your use case
- Add event logging for review purposes
- Respect user privacy and inform about monitoring

### ❌ DON'T:

- Modify existing components to integrate this
- Block the main UI thread with heavy processing
- Store sensitive biometric data
- Use for production without thorough testing
- Rely solely on client-side proctoring for security

## Example Integration with Your Chat Component

```typescript
// In your existing Chat.tsx (minimal changes)
import { ProctoringEngine } from "../proctoring";

export function Chat(props: ChatProps) {
  const [proctoringEngine] = useState(() => new ProctoringEngine());

  // When interview starts and stream is available
  useEffect(() => {
    if (props.isInterviewMode && stream) {
      proctoringEngine.start(stream);

      // Optional: Listen to critical events
      proctoringEngine.on("tab_switched", (event) => {
        // Handle tab switch (maybe show warning)
      });
    }

    return () => proctoringEngine.stop();
  }, [props.isInterviewMode, stream]);

  // Rest of your existing Chat component logic...
}
```

## Customization

### Custom Event Handlers

```typescript
engine.on("suspicious_gaze", (event) => {
  // Custom logic for your app
  if (event.data.duration > 5000) {
    showWarningToCandidate("Please look at the camera");
  }
});
```

### Custom Scoring

```typescript
engine.updateConfig({
  scoringThreshold: 150, // More lenient
  frameRate: 5, // Lower performance impact
});
```

### Custom Detection Config

```typescript
const engine = new ProctoringEngine({
  // Only enable what you need
  enableFaceDetection: true,
  enableGazeTracking: false, // Disable gaze tracking
  enableMotionDetection: true,
  enableLightingAnalysis: false,
  enableTabSwitchDetection: true,
});
```

## Testing

The module includes comprehensive error handling and graceful degradation:

- Falls back gracefully if MediaPipe fails to load
- Handles camera permission issues
- Recovers from temporary detection failures
- Provides detailed error events for debugging

## Support

This proctoring module is designed to be:

- **Zero-dependency** on your existing code
- **Plug-and-play** with any webcam-enabled application
- **Performance-optimized** for real-time use
- **Privacy-focused** with local-only processing
