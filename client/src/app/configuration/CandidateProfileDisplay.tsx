// Candidate Profile Display Component

import {
  Person,
  Work,
  School,
  Code,
  Assignment,
  Edit,
} from "@mui/icons-material";
import { Box, Paper, Typography, Chip, Button, Divider } from "@mui/material";

interface CandidateProfile {
  name: string;
  role: string;
  experience:
    | Array<{
        title: string;
        company: string;
        duration: string;
        description: string;
        technologies: string[];
      }>
    | string;
  skills: string[];
  projects: string[];
  education: string;
}

interface CandidateProfileDisplayProps {
  profile: CandidateProfile;
  onStartInterview: () => void;
  onClear: () => void;
}

export const CandidateProfileDisplay = ({
  profile,
  onStartInterview,
  onClear,
}: CandidateProfileDisplayProps) => {
  return (
    <Paper
      sx={{
        borderRadius: "16px",
        backgroundColor: "#FFFFFF",
        border: "1px solid #E9E5E0",
        p: 3,
        mb: 3,
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
        }}
      >
        <Typography
          variant="h6"
          sx={{
            fontWeight: 600,
            color: "#111111",
            fontFamily: "Inter, Arial, sans-serif",
          }}
        >
          Candidate Profile
        </Typography>
        <Button
          size="small"
          onClick={onClear}
          sx={{
            textTransform: "none",
            color: "#817973",
          }}
        >
          Upload Different Resume
        </Button>
      </Box>

      <Divider sx={{ mb: 2 }} />

      {/* Name and Role */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
          <Person sx={{ fontSize: 20, color: "#667eea", mr: 1 }} />
          <Typography
            variant="h6"
            sx={{
              fontWeight: 600,
              color: "#111111",
              fontFamily: "Inter, Arial, sans-serif",
            }}
          >
            {profile.name}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", ml: 3.5 }}>
          <Work sx={{ fontSize: 18, color: "#AEA69F", mr: 1 }} />
          <Typography
            sx={{
              color: "#3F3B37",
              fontFamily: "Inter, Arial, sans-serif",
            }}
          >
            {profile.role}
          </Typography>
        </Box>
        <Typography
          variant="body2"
          sx={{
            color: "#817973",
            fontFamily: "Inter, Arial, sans-serif",
            ml: 3.5,
            mt: 0.5,
          }}
        >
          {Array.isArray(profile.experience)
            ? `${profile.experience.length} work experience${profile.experience.length !== 1 ? "s" : ""}`
            : profile.experience}
        </Typography>
      </Box>

      {/* Skills */}
      {profile.skills && profile.skills.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
            <Code sx={{ fontSize: 20, color: "#667eea", mr: 1 }} />
            <Typography
              variant="body1"
              sx={{
                fontWeight: 600,
                color: "#111111",
                fontFamily: "Inter, Arial, sans-serif",
              }}
            >
              Skills
            </Typography>
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, ml: 3.5 }}>
            {profile.skills.map((skill, index) => (
              <Chip
                key={index}
                label={skill}
                size="small"
                sx={{
                  backgroundColor: "#F4F0FF",
                  color: "#667eea",
                  fontFamily: "Inter, Arial, sans-serif",
                  fontSize: "12px",
                }}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* Projects */}
      {profile.projects && profile.projects.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
            <Assignment sx={{ fontSize: 20, color: "#667eea", mr: 1 }} />
            <Typography
              variant="body1"
              sx={{
                fontWeight: 600,
                color: "#111111",
                fontFamily: "Inter, Arial, sans-serif",
              }}
            >
              Notable Projects
            </Typography>
          </Box>
          <Box sx={{ ml: 3.5 }}>
            {profile.projects.slice(0, 3).map((project, index) => (
              <Typography
                key={index}
                variant="body2"
                sx={{
                  color: "#3F3B37",
                  fontFamily: "Inter, Arial, sans-serif",
                  mb: 0.5,
                }}
              >
                • {project}
              </Typography>
            ))}
          </Box>
        </Box>
      )}

      {/* Education */}
      {profile.education && (
        <Box sx={{ mb: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", mb: 0.5 }}>
            <School sx={{ fontSize: 20, color: "#667eea", mr: 1 }} />
            <Typography
              variant="body1"
              sx={{
                fontWeight: 600,
                color: "#111111",
                fontFamily: "Inter, Arial, sans-serif",
              }}
            >
              Education
            </Typography>
          </Box>
          <Typography
            variant="body2"
            sx={{
              color: "#3F3B37",
              fontFamily: "Inter, Arial, sans-serif",
              ml: 3.5,
            }}
          >
            {profile.education}
          </Typography>
        </Box>
      )}

      <Divider sx={{ mb: 2 }} />

      {/* Action Button */}
      <Button
        fullWidth
        variant="contained"
        onClick={onStartInterview}
        sx={{
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          color: "#FFFFFF",
          fontWeight: 600,
          fontSize: "16px",
          textTransform: "none",
          py: 1.5,
          borderRadius: "12px",
          fontFamily: "Inter, Arial, sans-serif",
          "&:hover": {
            background: "linear-gradient(135deg, #5a6fd6 0%, #6a4190 100%)",
          },
        }}
      >
        Start Interview →
      </Button>
    </Paper>
  );
};
