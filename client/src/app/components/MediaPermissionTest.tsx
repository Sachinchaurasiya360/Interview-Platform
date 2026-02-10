/**
 * MediaPermissionTest Component
 * Test and demonstration component for media permissions
 *
 * This component can be used to:
 * - Test permission requests
 * - Debug permission issues
 * - Demonstrate permission API usage
 *
 * To use: Import and render this component anywhere in your app
 */

import { useState } from "react";
import styled from "@emotion/styled";
import { useMediaPermissions } from "../hooks/useMediaPermissions";

const Container = styled.div`
  max-width: 800px;
  margin: 40px auto;
  padding: 30px;
  background: #f5f5f5;
  border-radius: 12px;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
`;

const Title = styled.h2`
  color: #333;
  margin: 0 0 20px 0;
`;

const Section = styled.div`
  background: white;
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
`;

const SectionTitle = styled.h3`
  color: #555;
  margin: 0 0 15px 0;
  font-size: 18px;
`;

const StatusGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
  margin-bottom: 20px;
`;

const StatusCard = styled.div<{ status: string }>`
  padding: 15px;
  border-radius: 6px;
  background: ${(props) =>
    props.status === "granted"
      ? "#e8f5e9"
      : props.status === "denied"
        ? "#ffebee"
        : props.status === "prompt"
          ? "#fff3e0"
          : "#f5f5f5"};
  border-left: 4px solid
    ${(props) =>
      props.status === "granted"
        ? "#4caf50"
        : props.status === "denied"
          ? "#f44336"
          : props.status === "prompt"
            ? "#ff9800"
            : "#9e9e9e"};
`;

const StatusLabel = styled.div`
  font-size: 14px;
  color: #666;
  margin-bottom: 5px;
`;

const StatusValue = styled.div`
  font-size: 18px;
  font-weight: 600;
  color: #333;
  text-transform: capitalize;
`;

const Button = styled.button`
  background: #667eea;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  margin-right: 10px;
  margin-bottom: 10px;
  transition: background 0.2s;

  &:hover {
    background: #5568d3;
  }

  &:disabled {
    background: #ccc;
    cursor: not-allowed;
  }
`;

const VideoPreview = styled.video`
  width: 100%;
  max-width: 640px;
  border-radius: 8px;
  background: #000;
  margin-top: 15px;
`;

const ErrorBox = styled.div`
  background: #ffebee;
  border: 1px solid #f44336;
  border-radius: 6px;
  padding: 12px;
  color: #c62828;
  margin-top: 15px;
`;

const InfoBox = styled.div`
  background: #e3f2fd;
  border: 1px solid #2196f3;
  border-radius: 6px;
  padding: 12px;
  color: #1565c0;
  margin-bottom: 15px;
  font-size: 14px;
`;

const Code = styled.code`
  background: #f5f5f5;
  padding: 2px 6px;
  border-radius: 3px;
  font-family: "Courier New", monospace;
  font-size: 13px;
`;

export const MediaPermissionTest: React.FC = () => {
  const {
    permissions,
    hasAllPermissions,
    requestPermissions,
    checkPermissions,
    error,
    isRequesting,
  } = useMediaPermissions();

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [videoRef, setVideoRef] = useState<HTMLVideoElement | null>(null);

  const handleRequestPermissions = async () => {
    const mediaStream = await requestPermissions();
    if (mediaStream) {
      setStream(mediaStream);
      if (videoRef) {
        videoRef.srcObject = mediaStream;
      }
    }
  };

  const handleStopStream = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      if (videoRef) {
        videoRef.srcObject = null;
      }
    }
  };

  const handleCheckPermissions = async () => {
    await checkPermissions();
  };

  return (
    <Container>
      <Title>📹 Media Permission Testing Dashboard</Title>

      <Section>
        <SectionTitle>Permission Status</SectionTitle>
        <InfoBox>
          This dashboard helps you test and debug media permissions. Use it to
          verify that permissions are working correctly.
        </InfoBox>
        <StatusGrid>
          <StatusCard status={permissions.camera}>
            <StatusLabel>📹 Camera Permission</StatusLabel>
            <StatusValue>
              {permissions.camera === "unknown"
                ? "Not Checked"
                : permissions.camera}
            </StatusValue>
          </StatusCard>
          <StatusCard status={permissions.microphone}>
            <StatusLabel>🎤 Microphone Permission</StatusLabel>
            <StatusValue>
              {permissions.microphone === "unknown"
                ? "Not Checked"
                : permissions.microphone}
            </StatusValue>
          </StatusCard>
        </StatusGrid>
        <StatusCard status={hasAllPermissions ? "granted" : "denied"}>
          <StatusLabel>✅ All Permissions Status</StatusLabel>
          <StatusValue>
            {hasAllPermissions ? "All Granted" : "Incomplete"}
          </StatusValue>
        </StatusCard>
      </Section>

      <Section>
        <SectionTitle>Actions</SectionTitle>
        <Button onClick={handleRequestPermissions} disabled={isRequesting}>
          {isRequesting ? "Requesting..." : "Request Permissions"}
        </Button>
        <Button onClick={handleCheckPermissions} disabled={isRequesting}>
          Refresh Status
        </Button>
        {stream && (
          <Button onClick={handleStopStream}>Stop Video Stream</Button>
        )}

        {error && <ErrorBox>❌ Error: {error}</ErrorBox>}
      </Section>

      {stream && (
        <Section>
          <SectionTitle>Video Preview</SectionTitle>
          <VideoPreview ref={setVideoRef} autoPlay muted playsInline />
          <InfoBox>
            ✅ Video stream is active. Camera and microphone are accessible.
          </InfoBox>
        </Section>
      )}

      <Section>
        <SectionTitle>📚 How It Works</SectionTitle>
        <div style={{ lineHeight: "1.8", color: "#555" }}>
          <p>
            <strong>1. Automatic Check:</strong> On mount, the component checks
            current permission status using the Permissions API.
          </p>
          <p>
            <strong>2. Request Permissions:</strong> Clicking "Request
            Permissions" calls <Code>getUserMedia()</Code> to request camera and
            microphone access.
          </p>
          <p>
            <strong>3. Stream Management:</strong> When granted, a MediaStream
            is created and displayed in the video preview.
          </p>
          <p>
            <strong>4. Cleanup:</strong> Always stop tracks when done to release
            the camera/microphone.
          </p>
        </div>
      </Section>

      <Section>
        <SectionTitle>🔧 Browser DevTools Tips</SectionTitle>
        <div style={{ lineHeight: "1.8", color: "#555" }}>
          <p>
            <strong>Chrome/Edge:</strong> Click the lock icon in the address bar
            → Site settings → Reset permissions
          </p>
          <p>
            <strong>Firefox:</strong> Click the lock icon → Clear permissions
            and data → Reload page
          </p>
          <p>
            <strong>Safari:</strong> Safari → Preferences → Websites →
            Camera/Microphone → Select your site → Reset
          </p>
        </div>
      </Section>
    </Container>
  );
};
