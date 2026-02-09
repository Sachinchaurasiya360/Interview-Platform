// Resume Upload Component for AI Interview Platform

import {
  CloudUpload,
  Description,
  CheckCircle,
  Error as ErrorIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Typography,
  LinearProgress,
} from "@mui/material";
import { useCallback, useState } from "react";
import { config } from "../../config";

interface CandidateProfile {
  personalInfo?: {
    name: string;
    email?: string;
    phone?: string;
    location?: string;
  };
  name?: string; // Fallback for legacy format
  role?: string;
  summary?: string;
  experience?:
    | Array<{
        title: string;
        company: string;
        duration: string;
        description: string;
        technologies: string[];
      }>
    | string;
  skills?:
    | {
        technical?: string[];
        tools?: string[];
        frameworks?: string[];
        languages?: string[];
      }
    | string[]; // Support both new and legacy format
  projects?:
    | Array<{
        name: string;
        description: string;
        technologies: string[];
        highlights?: string[];
      }>
    | string[]; // Support both formats
  education?:
    | Array<{
        degree: string;
        institution: string;
        year: string;
      }>
    | string;
  certifications?: string[];
  overallLevel?: string;
  focusAreas?: string[];
  interviewTopics?: string[];
}

interface ResumeUploadProps {
  onProfileExtracted: (profile: CandidateProfile) => void;
  onStartInterview: () => void;
}

export const ResumeUpload = ({
  onProfileExtracted,
  onStartInterview,
}: ResumeUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [candidateProfile, setCandidateProfile] =
    useState<CandidateProfile | null>(null);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      validateAndUploadFile(file);
    }
  }, []);

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        validateAndUploadFile(file);
      }
    },
    [],
  );

  const validateAndUploadFile = async (file: File) => {
    setError(null);

    // Validate file type
    const validTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ];

    if (
      !validTypes.includes(file.type) &&
      !file.name.match(/\.(pdf|docx|doc)$/i)
    ) {
      setError("Please upload a PDF or DOCX file");
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be less than 5MB");
      return;
    }

    setUploadedFile(file);
    setIsUploading(true);
    setError(null);

    try {
      // Upload and analyze resume
      const formData = new FormData();
      formData.append("resume", file);

      const response = await fetch(
        `${config.LOAD_URL.replace("/load", "")}/upload-resume`,
        {
          method: "POST",
          body: formData,
        },
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to upload resume");
      }

      const data = await response.json();
      setCandidateProfile(data.profile);
      onProfileExtracted(data.profile);
    } catch (err: any) {
      setError(err.message || "Failed to upload and analyze resume");
      setUploadedFile(null);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Box sx={{ mb: 3 }}>
      <Typography
        variant="h6"
        sx={{
          mb: 2,
          fontWeight: 600,
          color: "#111111",
          fontFamily: "Inter, Arial, sans-serif",
        }}
      >
        Upload Resume
      </Typography>

      {!uploadedFile ? (
        <Paper
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          sx={{
            border: `2px dashed ${isDragging ? "#667eea" : "#D6D1CB"}`,
            borderRadius: "16px",
            backgroundColor: isDragging ? "#f4f0ff" : "#FAFAFA",
            p: 4,
            textAlign: "center",
            cursor: "pointer",
            transition: "all 0.2s",
            "&:hover": {
              borderColor: "#AEA69F",
              backgroundColor: "#F5F5F5",
            },
          }}
        >
          <input
            type="file"
            accept=".pdf,.docx,.doc"
            onChange={handleFileSelect}
            style={{ display: "none" }}
            id="resume-upload-input"
          />
          <label
            htmlFor="resume-upload-input"
            style={{ cursor: "pointer", display: "block" }}
          >
            <CloudUpload sx={{ fontSize: 48, color: "#AEA69F", mb: 2 }} />
            <Typography
              variant="body1"
              sx={{
                fontWeight: 600,
                color: "#111111",
                mb: 1,
                fontFamily: "Inter, Arial, sans-serif",
              }}
            >
              Drop your resume here or click to browse
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "#817973",
                fontFamily: "Inter, Arial, sans-serif",
              }}
            >
              Supports PDF and DOCX (max 5MB)
            </Typography>
          </label>
        </Paper>
      ) : (
        <Paper
          sx={{
            borderRadius: "16px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #E9E5E0",
            p: 3,
          }}
        >
          {isUploading ? (
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                <CircularProgress size={24} sx={{ mr: 2 }} />
                <Typography
                  sx={{
                    fontWeight: 500,
                    color: "#111111",
                    fontFamily: "Inter, Arial, sans-serif",
                  }}
                >
                  Analyzing resume...
                </Typography>
              </Box>
              <LinearProgress />
              <Typography
                variant="body2"
                sx={{
                  color: "#817973",
                  mt: 2,
                  fontFamily: "Inter, Arial, sans-serif",
                }}
              >
                Extracting candidate information using AI
              </Typography>
            </Box>
          ) : (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center" }}>
                <Description sx={{ fontSize: 40, color: "#667eea", mr: 2 }} />
                <Box>
                  <Typography
                    sx={{
                      fontWeight: 600,
                      color: "#111111",
                      fontFamily: "Inter, Arial, sans-serif",
                    }}
                  >
                    {uploadedFile.name}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#817973",
                      fontFamily: "Inter, Arial, sans-serif",
                    }}
                  >
                    {(uploadedFile.size / 1024).toFixed(2)} KB
                  </Typography>
                </Box>
              </Box>
              <CheckCircle sx={{ fontSize: 32, color: "#28a745" }} />
            </Box>
          )}
        </Paper>
      )}

      {/* Profile Analysis Results */}
      {candidateProfile && !isUploading && (
        <Paper
          sx={{
            mt: 3,
            borderRadius: "16px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #E9E5E0",
            p: 3,
          }}
        >
          <Typography
            variant="h6"
            sx={{
              mb: 3,
              fontWeight: 600,
              color: "#111111",
              fontFamily: "Inter, Arial, sans-serif",
              display: "flex",
              alignItems: "center",
            }}
          >
            <CheckCircle sx={{ color: "#28a745", mr: 1 }} />
            Resume Analysis Complete
          </Typography>

          <Box sx={{ mb: 3 }}>
            <Typography
              variant="h6"
              sx={{ color: "#111111", fontWeight: 600, mb: 1 }}
            >
              {candidateProfile.personalInfo?.name || candidateProfile.name}
            </Typography>
            <Typography variant="body1" sx={{ color: "#667eea", mb: 2 }}>
              {candidateProfile.role} •{" "}
              {Array.isArray(candidateProfile.experience)
                ? `${candidateProfile.experience.length} work experience${candidateProfile.experience.length !== 1 ? "s" : ""}`
                : candidateProfile.experience}
            </Typography>

            {candidateProfile.summary && (
              <Typography variant="body2" sx={{ color: "#817973", mb: 3 }}>
                {candidateProfile.summary}
              </Typography>
            )}

            {/* Skills */}
            {candidateProfile.skills && (
              <Box sx={{ mb: 3 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ color: "#111111", fontWeight: 600, mb: 1 }}
                >
                  Technical Skills
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {(Array.isArray(candidateProfile.skills)
                    ? candidateProfile.skills
                    : candidateProfile.skills.technical || []
                  )
                    .slice(0, 6)
                    .map((skill, index) => (
                      <Box
                        key={index}
                        sx={{
                          px: 2,
                          py: 0.5,
                          backgroundColor: "#F0F4FF",
                          color: "#667eea",
                          borderRadius: "20px",
                          fontSize: "0.875rem",
                          fontFamily: "Inter, Arial, sans-serif",
                        }}
                      >
                        {skill}
                      </Box>
                    ))}
                </Box>
              </Box>
            )}

            {/* Projects */}
            {candidateProfile.projects &&
              candidateProfile.projects.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{ color: "#111111", fontWeight: 600, mb: 2 }}
                  >
                    Key Projects
                  </Typography>
                  {candidateProfile.projects
                    .slice(0, 3)
                    .map((project, index) => (
                      <Box
                        key={index}
                        sx={{
                          mb: 2,
                          p: 2,
                          backgroundColor: "#FAFAFA",
                          borderRadius: "8px",
                        }}
                      >
                        <Typography
                          variant="body2"
                          sx={{ color: "#111111", fontWeight: 600 }}
                        >
                          {typeof project === "string" ? project : project.name}
                        </Typography>
                        {typeof project !== "string" && project.description && (
                          <Typography
                            variant="body2"
                            sx={{ color: "#817973", mt: 0.5 }}
                          >
                            {project.description.length > 150
                              ? project.description.substring(0, 150) + "..."
                              : project.description}
                          </Typography>
                        )}
                        {typeof project !== "string" &&
                          project.technologies && (
                            <Box
                              sx={{
                                mt: 1,
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 0.5,
                              }}
                            >
                              {project.technologies
                                .slice(0, 4)
                                .map((tech, techIndex) => (
                                  <Typography
                                    key={techIndex}
                                    variant="caption"
                                    sx={{
                                      px: 1,
                                      py: 0.25,
                                      backgroundColor: "#E8F2FF",
                                      color: "#4A6FA5",
                                      borderRadius: "12px",
                                      fontSize: "0.75rem",
                                    }}
                                  >
                                    {tech}
                                  </Typography>
                                ))}
                            </Box>
                          )}
                      </Box>
                    ))}
                </Box>
              )}

            {/* Focus Areas for Interview */}
            {candidateProfile.focusAreas &&
              candidateProfile.focusAreas.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{ color: "#111111", fontWeight: 600, mb: 1 }}
                  >
                    Interview Focus Areas
                  </Typography>
                  <Typography variant="body2" sx={{ color: "#817973" }}>
                    {candidateProfile.focusAreas.join(" • ")}
                  </Typography>
                </Box>
              )}

            {candidateProfile.overallLevel && (
              <Box sx={{ mb: 3 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ color: "#111111", fontWeight: 600, mb: 1 }}
                >
                  Experience Level
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    px: 2,
                    py: 1,
                    backgroundColor: "#E8F5E8",
                    color: "#4CAF50",
                    borderRadius: "8px",
                    display: "inline-block",
                    fontWeight: 500,
                  }}
                >
                  {candidateProfile.overallLevel}
                </Typography>
              </Box>
            )}
          </Box>

          <Box sx={{ display: "flex", gap: 2 }}>
            <Button
              variant="contained"
              size="large"
              onClick={onStartInterview}
              sx={{
                backgroundColor: "#667eea",
                color: "white",
                fontWeight: 600,
                py: 1.5,
                px: 4,
                borderRadius: "12px",
                textTransform: "none",
                fontSize: "1rem",
                fontFamily: "Inter, Arial, sans-serif",
                flex: 1,
                "&:hover": {
                  backgroundColor: "#5a67d8",
                },
              }}
            >
              Start Technical Interview
            </Button>

            <Button
              variant="outlined"
              size="large"
              onClick={() => {
                setCandidateProfile(null);
                setUploadedFile(null);
                setError(null);
              }}
              sx={{
                borderColor: "#D6D1CB",
                color: "#817973",
                fontWeight: 600,
                py: 1.5,
                px: 3,
                borderRadius: "12px",
                textTransform: "none",
                fontSize: "1rem",
                fontFamily: "Inter, Arial, sans-serif",
                "&:hover": {
                  borderColor: "#AEA69F",
                  backgroundColor: "#F5F5F5",
                },
              }}
            >
              Upload Different Resume
            </Button>
          </Box>
        </Paper>
      )}

      {error && (
        <Box
          sx={{
            mt: 2,
            p: 2,
            backgroundColor: "#FFEBEE",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
          }}
        >
          <ErrorIcon sx={{ color: "#d32f2f", mr: 1 }} />
          <Typography
            variant="body2"
            sx={{
              color: "#d32f2f",
              fontFamily: "Inter, Arial, sans-serif",
            }}
          >
            {error}
          </Typography>
        </Box>
      )}
    </Box>
  );
};
