/**
 * Proctoring Panel Component
 * Real-time proctoring status display for interview monitoring
 */

import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Chip,
  LinearProgress,
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Collapse,
  IconButton,
  Divider,
} from "@mui/material";
import {
  Visibility,
  VisibilityOff,
  Face,
  Warning,
  Error,
  CheckCircle,
  RemoveRedEye,
  DirectionsRun,
  Lightbulb,
  Computer,
  ExpandLess,
  ExpandMore,
} from "@mui/icons-material";
import type { ProctoringEvent, ProctoringStats } from "../../proctoring";

interface ProctoringPanelProps {
  isActive: boolean;
  score: number;
  stats: ProctoringStats | null;
  recentEvents: ProctoringEvent[];
  onToggleVisibility?: () => void;
  isMinimized?: boolean;
}

interface EventDisplayConfig {
  icon: React.ReactElement;
  color: string;
  label: string;
}

const eventConfigs: Record<string, EventDisplayConfig> = {
  no_face_detected: {
    icon: <Face />,
    color: "#f59e0b",
    label: "No face detected",
  },
  multiple_faces_detected: {
    icon: <Face />,
    color: "#dc2626",
    label: "Multiple faces",
  },
  looking_away: {
    icon: <RemoveRedEye />,
    color: "#f59e0b",
    label: "Looking away",
  },
  excessive_movement: {
    icon: <DirectionsRun />,
    color: "#f59e0b",
    label: "Excessive movement",
  },
  suspicious_gaze: {
    icon: <RemoveRedEye />,
    color: "#f59e0b",
    label: "Suspicious gaze",
  },
  tab_switched: {
    icon: <Computer />,
    color: "#dc2626",
    label: "Tab switched",
  },
  window_blur: {
    icon: <Computer />,
    color: "#f59e0b",
    label: "Window unfocused",
  },
  poor_lighting: {
    icon: <Lightbulb />,
    color: "#6b7280",
    label: "Poor lighting",
  },
  suspicious_behavior_threshold: {
    icon: <Error />,
    color: "#dc2626",
    label: "High suspicion",
  },
};

export const ProctoringPanel: React.FC<ProctoringPanelProps> = ({
  isActive,
  score,
  stats,
  recentEvents,
  onToggleVisibility,
  isMinimized = false,
}) => {
  const [expandedSections, setExpandedSections] = useState({
    alerts: true,
    events: false,
    stats: false,
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const getScoreColor = (score: number) => {
    if (score < 30) return "#22c55e"; // Green
    if (score < 60) return "#f59e0b"; // Orange
    if (score < 90) return "#f97316"; // Dark orange
    return "#dc2626"; // Red
  };

  const getScoreStatus = (score: number) => {
    if (score < 30) return { label: "Good", icon: <CheckCircle /> };
    if (score < 60) return { label: "Caution", icon: <Warning /> };
    if (score < 90) return { label: "Warning", icon: <Warning /> };
    return { label: "Critical", icon: <Error /> };
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    }
    return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  };

  const highPriorityEvents = recentEvents
    .filter(
      (event) =>
        event.severity === "high" ||
        event.type === "suspicious_behavior_threshold",
    )
    .slice(0, 3);

  if (isMinimized) {
    return (
      <Paper
        sx={{
          position: "fixed",
          top: 80,
          right: 16,
          p: 1,
          minWidth: 60,
          zIndex: 1000,
          borderRadius: 2,
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.15)",
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
          }}
        >
          <Typography variant="caption" color="textSecondary">
            Score
          </Typography>
          <Typography
            variant="h6"
            sx={{ color: getScoreColor(score), fontWeight: "bold" }}
          >
            {score}
          </Typography>
          <IconButton size="small" onClick={onToggleVisibility}>
            <ExpandMore />
          </IconButton>
        </Box>
      </Paper>
    );
  }

  return (
    <Box
      sx={{
        width: 320,
        height: "100%",
        borderLeft: "1px solid #E9E5E0",
        backgroundColor: "#FFFFFF",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <Box
        sx={{
          p: 2,
          borderBottom: "1px solid #E9E5E0",
          backgroundColor: "#F8F9FA",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 1,
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: "16px" }}>
            Proctoring Monitor
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Chip
              size="small"
              label={isActive ? "Active" : "Inactive"}
              color={isActive ? "success" : "default"}
              variant="filled"
            />
            <IconButton size="small" onClick={onToggleVisibility}>
              <ExpandLess />
            </IconButton>
          </Box>
        </Box>

        {/* Score Display */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="caption"
              color="textSecondary"
              sx={{ display: "block" }}
            >
              Suspicion Score
            </Typography>
            <LinearProgress
              variant="determinate"
              value={Math.min(score, 100)}
              sx={{
                height: 8,
                borderRadius: 4,
                backgroundColor: "#E5E7EB",
                "& .MuiLinearProgress-bar": {
                  backgroundColor: getScoreColor(score),
                  borderRadius: 4,
                },
              }}
            />
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            {getScoreStatus(score).icon}
            <Typography
              variant="h6"
              sx={{ color: getScoreColor(score), fontWeight: "bold" }}
            >
              {score}/100
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, overflow: "auto", p: 1 }}>
        {/* High Priority Alerts */}
        {highPriorityEvents.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                p: 1,
              }}
              onClick={() => toggleSection("alerts")}
              style={{ cursor: "pointer" }}
            >
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 600, color: "#dc2626" }}
              >
                Critical Alerts ({highPriorityEvents.length})
              </Typography>
              {expandedSections.alerts ? <ExpandLess /> : <ExpandMore />}
            </Box>
            <Collapse in={expandedSections.alerts}>
              <Box sx={{ px: 1 }}>
                {highPriorityEvents.map((event, index) => (
                  <Alert
                    key={index}
                    severity="error"
                    sx={{
                      mb: 1,
                      fontSize: "12px",
                      "& .MuiAlert-message": { fontSize: "12px" },
                    }}
                  >
                    {event.description}
                  </Alert>
                ))}
              </Box>
            </Collapse>
          </Box>
        )}

        {/* Recent Events */}
        <Box sx={{ mb: 2 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              p: 1,
            }}
            onClick={() => toggleSection("events")}
            style={{ cursor: "pointer" }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Recent Events ({recentEvents.length})
            </Typography>
            {expandedSections.events ? <ExpandLess /> : <ExpandMore />}
          </Box>
          <Collapse in={expandedSections.events}>
            <List dense sx={{ px: 1 }}>
              {recentEvents.slice(0, 5).map((event, index) => {
                const config = eventConfigs[event.type] || {
                  icon: <Warning />,
                  color: "#6b7280",
                  label: event.type,
                };

                return (
                  <ListItem key={index} sx={{ px: 0, py: 0.5 }}>
                    <ListItemIcon
                      sx={{
                        minWidth: 24,
                        color: config.color,
                        "& .MuiSvgIcon-root": { fontSize: "small" },
                      }}
                    >
                      {config.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={config.label}
                      secondary={new Date(event.timestamp).toLocaleTimeString()}
                      primaryTypographyProps={{ fontSize: "12px" }}
                      secondaryTypographyProps={{ fontSize: "10px" }}
                    />
                  </ListItem>
                );
              })}
              {recentEvents.length === 0 && (
                <Typography
                  variant="caption"
                  color="textSecondary"
                  sx={{ p: 1 }}
                >
                  No events detected
                </Typography>
              )}
            </List>
          </Collapse>
        </Box>

        <Divider />

        {/* Statistics */}
        <Box sx={{ mt: 2 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              p: 1,
            }}
            onClick={() => toggleSection("stats")}
            style={{ cursor: "pointer" }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Session Statistics
            </Typography>
            {expandedSections.stats ? <ExpandLess /> : <ExpandMore />}
          </Box>
          <Collapse in={expandedSections.stats}>
            <Box sx={{ px: 1 }}>
              {stats && (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  <Box
                    sx={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <Typography variant="caption">Duration:</Typography>
                    <Typography variant="caption">
                      {formatDuration(stats.sessionDuration)}
                    </Typography>
                  </Box>
                  <Box
                    sx={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <Typography variant="caption">Total Events:</Typography>
                    <Typography variant="caption">
                      {stats.totalEvents}
                    </Typography>
                  </Box>
                  <Box
                    sx={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <Typography variant="caption">High Severity:</Typography>
                    <Typography variant="caption" sx={{ color: "#dc2626" }}>
                      {stats.severityBreakdown.high}
                    </Typography>
                  </Box>
                  <Box
                    sx={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <Typography variant="caption">Medium Severity:</Typography>
                    <Typography variant="caption" sx={{ color: "#f59e0b" }}>
                      {stats.severityBreakdown.medium}
                    </Typography>
                  </Box>
                  <Box
                    sx={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <Typography variant="caption">Low Severity:</Typography>
                    <Typography variant="caption" sx={{ color: "#22c55e" }}>
                      {stats.severityBreakdown.low}
                    </Typography>
                  </Box>
                </Box>
              )}
            </Box>
          </Collapse>
        </Box>
      </Box>
    </Box>
  );
};
