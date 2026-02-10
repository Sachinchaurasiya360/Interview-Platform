/**
 * PermissionRequest Component
 * Handles requesting and managing camera and microphone permissions
 */

import { useEffect, useState } from "react";
import styled from "@emotion/styled";

interface PermissionRequestProps {
  onPermissionsGranted?: () => void;
  onPermissionsDenied?: () => void;
}

interface PermissionStatus {
  camera: PermissionState | "unknown";
  microphone: PermissionState | "unknown";
}

const Container = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
`;

const Modal = styled.div`
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border-radius: 20px;
  padding: 40px;
  max-width: 500px;
  width: 90%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
`;

const Title = styled.h2`
  color: #fff;
  font-size: 28px;
  margin: 0 0 10px 0;
  font-weight: 600;
`;

const Subtitle = styled.p`
  color: rgba(255, 255, 255, 0.7);
  font-size: 14px;
  margin: 0 0 30px 0;
  line-height: 1.6;
`;

const PermissionList = styled.div`
  margin: 30px 0;
`;

const PermissionItem = styled.div<{ status: string }>`
  display: flex;
  align-items: center;
  padding: 16px;
  margin-bottom: 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
  border-left: 3px solid
    ${(props) =>
      props.status === "granted"
        ? "#4caf50"
        : props.status === "denied"
          ? "#f44336"
          : "#ff9800"};
  transition: all 0.3s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
  }
`;

const PermissionIcon = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
  font-size: 20px;
`;

const PermissionInfo = styled.div`
  flex: 1;
`;

const PermissionName = styled.div`
  color: #fff;
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 4px;
`;

const PermissionStatus = styled.div<{ status: string }>`
  color: ${(props) =>
    props.status === "granted"
      ? "#4caf50"
      : props.status === "denied"
        ? "#f44336"
        : "#ff9800"};
  font-size: 13px;
  font-weight: 500;
  text-transform: capitalize;
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 12px;
  margin-top: 30px;
`;

const Button = styled.button<{ primary?: boolean }>`
  flex: 1;
  padding: 14px 24px;
  border-radius: 10px;
  border: none;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  background: ${(props) =>
    props.primary
      ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
      : "rgba(255, 255, 255, 0.1)"};
  color: #fff;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
    background: ${(props) =>
      props.primary
        ? "linear-gradient(135deg, #764ba2 0%, #667eea 100%)"
        : "rgba(255, 255, 255, 0.15)"};
  }

  &:active {
    transform: translateY(0);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }
`;

const ErrorMessage = styled.div`
  background: rgba(244, 67, 54, 0.1);
  border: 1px solid rgba(244, 67, 54, 0.3);
  border-radius: 10px;
  padding: 12px 16px;
  margin-top: 20px;
  color: #f44336;
  font-size: 14px;
  line-height: 1.5;
`;

const InfoBox = styled.div`
  background: rgba(33, 150, 243, 0.1);
  border: 1px solid rgba(33, 150, 243, 0.3);
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 20px;
  color: #2196f3;
  font-size: 13px;
  line-height: 1.5;
`;

export const PermissionRequest: React.FC<PermissionRequestProps> = ({
  onPermissionsGranted,
  onPermissionsDenied,
}) => {
  const [permissions, setPermissions] = useState<PermissionStatus>({
    camera: "unknown",
    microphone: "unknown",
  });
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string>("");
  const [showModal, setShowModal] = useState(true);

  // Check current permission status on mount
  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    try {
      if (!navigator.permissions) {
        return;
      }

      const cameraPermission = await navigator.permissions.query({
        name: "camera" as PermissionName,
      });
      const micPermission = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });

      setPermissions({
        camera: cameraPermission.state,
        microphone: micPermission.state,
      });

      // If both are already granted, auto-close
      if (
        cameraPermission.state === "granted" &&
        micPermission.state === "granted"
      ) {
        setShowModal(false);
        onPermissionsGranted?.();
      }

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
      console.log("Permission API not supported, will request directly");
    }
  };

  const requestPermissions = async () => {
    setRequesting(true);
    setError("");

    try {
      // Request both camera and microphone access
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

      // Update permission status
      setPermissions({
        camera: "granted",
        microphone: "granted",
      });

      // Stop the stream - we just needed to get permission
      stream.getTracks().forEach((track) => track.stop());

      // Wait a bit to show success state
      setTimeout(() => {
        setShowModal(false);
        onPermissionsGranted?.();
      }, 1000);
    } catch (err: any) {
      console.error("Permission request failed:", err);

      let errorMessage = "Failed to get camera and microphone access. ";

      if (
        err.name === "NotAllowedError" ||
        err.name === "PermissionDeniedError"
      ) {
        errorMessage +=
          "You denied the permission request. Please allow access to continue.";
        setPermissions({
          camera: "denied",
          microphone: "denied",
        });
      } else if (err.name === "NotFoundError") {
        errorMessage +=
          "No camera or microphone found. Please connect a device and try again.";
      } else if (err.name === "NotReadableError") {
        errorMessage +=
          "Camera or microphone is already in use by another application.";
      } else {
        errorMessage += err.message || "Please check your browser settings.";
      }

      setError(errorMessage);
      onPermissionsDenied?.();
    } finally {
      setRequesting(false);
    }
  };

  const handleRetry = () => {
    setError("");
    requestPermissions();
  };

  const handleDismiss = () => {
    setShowModal(false);
    onPermissionsDenied?.();
  };

  if (!showModal) {
    return null;
  }

  const allGranted =
    permissions.camera === "granted" && permissions.microphone === "granted";
  const anyDenied =
    permissions.camera === "denied" || permissions.microphone === "denied";

  return (
    <Container>
      <Modal>
        <Title>🎥 Camera & Microphone Access</Title>
        <Subtitle>
          This interview platform requires access to your camera and microphone
          for proctoring and communication purposes.
        </Subtitle>

        <InfoBox>
          💡 Your privacy is important. The camera is used for proctoring during
          interviews, and the microphone enables voice communication with the AI
          interviewer.
        </InfoBox>

        <PermissionList>
          <PermissionItem status={permissions.camera}>
            <PermissionIcon>📹</PermissionIcon>
            <PermissionInfo>
              <PermissionName>Camera Access</PermissionName>
              <PermissionStatus status={permissions.camera}>
                {permissions.camera === "unknown"
                  ? "Not Requested"
                  : permissions.camera}
              </PermissionStatus>
            </PermissionInfo>
          </PermissionItem>

          <PermissionItem status={permissions.microphone}>
            <PermissionIcon>🎤</PermissionIcon>
            <PermissionInfo>
              <PermissionName>Microphone Access</PermissionName>
              <PermissionStatus status={permissions.microphone}>
                {permissions.microphone === "unknown"
                  ? "Not Requested"
                  : permissions.microphone}
              </PermissionStatus>
            </PermissionInfo>
          </PermissionItem>
        </PermissionList>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        <ButtonGroup>
          {!allGranted && (
            <>
              {anyDenied ? (
                <Button primary onClick={handleRetry} disabled={requesting}>
                  {requesting ? "Requesting..." : "Retry Permission Request"}
                </Button>
              ) : (
                <Button
                  primary
                  onClick={requestPermissions}
                  disabled={requesting}
                >
                  {requesting ? "Requesting..." : "Allow Access"}
                </Button>
              )}
              <Button onClick={handleDismiss} disabled={requesting}>
                Skip for Now
              </Button>
            </>
          )}
          {allGranted && (
            <Button primary onClick={() => setShowModal(false)}>
              Continue
            </Button>
          )}
        </ButtonGroup>
      </Modal>
    </Container>
  );
};
