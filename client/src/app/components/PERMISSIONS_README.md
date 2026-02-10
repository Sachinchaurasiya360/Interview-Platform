# Media Permissions System

This directory contains components and hooks for managing camera and microphone permissions in the interview platform.

## Components

### PermissionRequest

A modal component that requests camera and microphone permissions from the user.

**Usage:**

```tsx
import { PermissionRequest } from "./app/components/PermissionRequest";

<PermissionRequest
  onPermissionsGranted={() => {
    console.log("Permissions granted!");
  }}
  onPermissionsDenied={() => {
    console.log("Permissions denied");
  }}
/>;
```

**Features:**

- 🎨 Beautiful, user-friendly UI
- 📊 Real-time permission status display
- 🔄 Retry mechanism for denied permissions
- ⚠️ Clear error messages
- ✅ Auto-dismisses when permissions are already granted

## Hooks

### useMediaPermissions

A custom hook for managing media device permissions programmatically.

**Usage:**

```tsx
import { useMediaPermissions } from "./app/hooks/useMediaPermissions";

function MyComponent() {
  const { permissions, hasAllPermissions, requestPermissions, error } =
    useMediaPermissions();

  const handleRequest = async () => {
    const stream = await requestPermissions();
    if (stream) {
      // Use the media stream
      // Remember to stop tracks when done: stream.getTracks().forEach(t => t.stop())
    }
  };

  return (
    <div>
      <p>Camera: {permissions.camera}</p>
      <p>Microphone: {permissions.microphone}</p>
      <button onClick={handleRequest}>Request Permissions</button>
    </div>
  );
}
```

**API:**

- `permissions` - Current permission states (`{ camera, microphone }`)
- `hasAllPermissions` - Boolean indicating if all permissions are granted
- `requestPermissions()` - Async function to request permissions, returns MediaStream or null
- `checkPermissions()` - Async function to check current permission status
- `error` - Error message if permission request fails
- `isRequesting` - Boolean indicating if a request is in progress

### Helper Functions

**getMediaStream(constraints?)**

```tsx
import { getMediaStream } from "./app/hooks/useMediaPermissions";

const stream = await getMediaStream({
  video: { width: 1920, height: 1080 },
  audio: true,
});
```

**stopMediaStream(stream)**

```tsx
import { stopMediaStream } from "./app/hooks/useMediaPermissions";

stopMediaStream(myStream); // Stops all tracks
```

## Integration in App

The permission request is integrated into the main App component and appears when the app first loads. It will:

1. Check if permissions are already granted
2. If not, display a modal requesting permissions
3. Show real-time permission status
4. Provide retry option if permissions are denied
5. Allow users to skip (with a warning toast)

## Permission States

Permissions can be in one of these states:

- `"granted"` - User has granted permission
- `"denied"` - User has denied permission
- `"prompt"` - Browser will prompt when requested
- `"unknown"` - Status not yet determined (fallback)

## Browser Compatibility

- ✅ Chrome/Edge (full support)
- ✅ Firefox (full support)
- ✅ Safari (full support)
- ⚠️ Older browsers may not support Permissions API (will fallback to direct getUserMedia)

## Security Considerations

- Permissions must be requested in a secure context (HTTPS or localhost)
- User interaction is required to trigger permission requests
- Permissions persist based on browser settings
- Users can revoke permissions at any time through browser settings

## Troubleshooting

### "Permission denied" error

- User clicked "Block" on the permission prompt
- Ask user to reset permissions in browser settings or retry

### "Device not found" error

- No camera/microphone connected
- Device may be in use by another application

### "Not allowed in this context" error

- Page is not served over HTTPS (except localhost)
- Request not triggered by user interaction

### Permissions not persisting

- Browser in incognito/private mode
- Browser settings prevent permission persistence
