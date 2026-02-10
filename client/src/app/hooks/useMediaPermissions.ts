/**
 * Custom hook for managing media device permissions
 * Provides utilities for checking and requesting camera/microphone access
 */

import { useState, useEffect, useCallback } from "react";

export interface MediaPermissions {
  camera: PermissionState | "unknown";
  microphone: PermissionState | "unknown";
}

export interface UseMediaPermissionsReturn {
  permissions: MediaPermissions;
  hasAllPermissions: boolean;
  requestPermissions: () => Promise<MediaStream | null>;
  checkPermissions: () => Promise<void>;
  error: string | null;
  isRequesting: boolean;
}

/**
 * Hook to manage camera and microphone permissions
 *
 * @returns Object containing permission states and request functions
 *
 * @example
 * ```tsx
 * const { permissions, hasAllPermissions, requestPermissions } = useMediaPermissions();
 *
 * // Request permissions
 * const stream = await requestPermissions();
 * if (stream) {
 *   // Use the media stream
 * }
 * ```
 */
export const useMediaPermissions = (): UseMediaPermissionsReturn => {
  const [permissions, setPermissions] = useState<MediaPermissions>({
    camera: "unknown",
    microphone: "unknown",
  });
  const [error, setError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  /**
   * Check current permission status using the Permissions API
   */
  const checkPermissions = useCallback(async () => {
    try {
      if (!navigator.permissions) {
        console.warn("Permissions API not supported");
        return;
      }

      const [cameraPermission, micPermission] = await Promise.all([
        navigator.permissions.query({ name: "camera" as PermissionName }),
        navigator.permissions.query({ name: "microphone" as PermissionName }),
      ]);

      setPermissions({
        camera: cameraPermission.state,
        microphone: micPermission.state,
      });

      // Listen for permission changes
      cameraPermission.addEventListener("change", () => {
        setPermissions((prev) => ({
          ...prev,
          camera: cameraPermission.state,
        }));
      });

      micPermission.addEventListener("change", () => {
        setPermissions((prev) => ({
          ...prev,
          microphone: micPermission.state,
        }));
      });
    } catch (err) {
      console.warn("Could not check permissions:", err);
    }
  }, []);

  /**
   * Request camera and microphone permissions
   * @returns MediaStream if successful, null otherwise
   */
  const requestPermissions =
    useCallback(async (): Promise<MediaStream | null> => {
      setIsRequesting(true);
      setError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: "user",
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        setPermissions({
          camera: "granted",
          microphone: "granted",
        });

        return stream;
      } catch (err: any) {
        console.error("Permission request failed:", err);

        let errorMessage = "Failed to get media access. ";

        switch (err.name) {
          case "NotAllowedError":
          case "PermissionDeniedError":
            errorMessage += "Permission was denied by the user.";
            setPermissions({
              camera: "denied",
              microphone: "denied",
            });
            break;
          case "NotFoundError":
            errorMessage += "No camera or microphone found.";
            break;
          case "NotReadableError":
            errorMessage += "Device is already in use.";
            break;
          case "OverconstrainedError":
            errorMessage += "Camera constraints could not be satisfied.";
            break;
          case "SecurityError":
            errorMessage += "Media access is not allowed in this context.";
            break;
          default:
            errorMessage += err.message || "Unknown error occurred.";
        }

        setError(errorMessage);
        return null;
      } finally {
        setIsRequesting(false);
      }
    }, []);

  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);

  const hasAllPermissions =
    permissions.camera === "granted" && permissions.microphone === "granted";

  return {
    permissions,
    hasAllPermissions,
    requestPermissions,
    checkPermissions,
    error,
    isRequesting,
  };
};

/**
 * Get a simple media stream for testing or immediate use
 * This is a standalone function for one-time permission requests
 *
 * @param constraints - Optional MediaStreamConstraints
 * @returns MediaStream or null
 */
export const getMediaStream = async (
  constraints?: MediaStreamConstraints,
): Promise<MediaStream | null> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(
      constraints || {
        video: { facingMode: "user" },
        audio: true,
      },
    );
    return stream;
  } catch (err) {
    console.error("Failed to get media stream:", err);
    return null;
  }
};

/**
 * Stop all tracks in a media stream
 * @param stream - MediaStream to stop
 */
export const stopMediaStream = (stream: MediaStream | null): void => {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }
};
