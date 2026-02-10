import "dotenv/config";

import { InworldError } from "@inworld/runtime/common";
import cors from "cors";
import express from "express";
import { createServer } from "http";
import { parse } from "url";
import { RawData, WebSocketServer } from "ws";

import { body, query } from "express-validator";

import { WS_APP_PORT } from "../constants";
import { InworldApp } from "./components/app";
import { MessageHandler } from "./components/message_handler";
import { generateCharacterPrompt } from "./character_generator";
import { ResumeParser } from "./resume_parser";
import { ResumeAnalyzer } from "./resume_analyzer";
import multer from "multer";

const app = express();
const server = createServer(app);
const webSocket = new WebSocketServer({ noServer: true });

// Configure CORS to allow requests from any origin on the network
app.use(
  cors({
    origin: true, // Allow all origins (for development on local network)
    credentials: true,
  }),
);
app.use(express.json({ limit: "50mb" })); // Increased for voice cloning audio uploads
app.use(express.static("frontend"));

// Configure multer for file uploads (resume files)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (req: any, file: any, cb: any) => {
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only PDF and DOCX files are allowed."));
    }
  },
});

const inworldApp = new InworldApp();

app.get("/health", (req, res) => {
  res.status(200).send("OK");
});

webSocket.on("connection", (ws, request) => {
  const { query } = parse(request.url!, true);
  const sessionId = query.sessionId?.toString();

  if (!inworldApp.connections?.[sessionId]) {
    console.log(`Session not found: ${sessionId}`);
    ws.close(1008, "Session not found");
    return;
  }

  inworldApp.connections[sessionId].ws =
    inworldApp.connections[sessionId].ws ?? ws;

  ws.on("error", console.error);

  const messageHandler = new MessageHandler(inworldApp, (data: any) =>
    ws.send(JSON.stringify(data)),
  );

  ws.on("message", (data: RawData) =>
    messageHandler.handleMessage(data, sessionId),
  );

  ws.on("close", (code, reason) => {
    console.log(
      `[Session ${sessionId}] WebSocket closed: code=${code}, reason=${reason.toString()}`,
    );

    // Clean up audio stream if it exists
    const connection = inworldApp.connections[sessionId];
    if (connection?.audioStreamManager) {
      console.log(
        `[Session ${sessionId}] Ending audio stream due to WebSocket close`,
      );
      connection.audioStreamManager.end();
      connection.audioStreamManager = undefined;
    }

    // Mark connection as unloaded
    if (connection) {
      connection.unloaded = true;
    }
  });
});

app.post(
  "/load",
  query("sessionId").trim().isLength({ min: 1 }),
  body("agent").isObject(),
  body("userName").trim().isLength({ min: 1 }),
  inworldApp.load.bind(inworldApp),
);

app.post(
  "/unload",
  query("sessionId").trim().isLength({ min: 1 }),
  inworldApp.unload.bind(inworldApp),
);

// Resume upload and analysis endpoint
app.post("/upload-resume", upload.single("resume"), async (req, res) => {
  console.log("\n📄 RESUME UPLOAD");

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const { buffer, originalname } = req.file;
    console.log(
      `📎 File: ${originalname} (${(buffer.length / 1024).toFixed(2)} KB)`,
    );

    // Parse resume with Gemini to get structured candidate profile
    const geminiResponse = await ResumeParser.parseResume(buffer, originalname);
    console.log(
      `📝 Gemini analysis complete, response length: ${geminiResponse.length}`,
    );

    if (!geminiResponse || geminiResponse.length < 50) {
      return res.status(400).json({
        error: "Resume analysis failed. Please try again with a valid resume.",
      });
    }

    // Parse the JSON response from Gemini
    let candidateProfile;
    try {
      // Clean Gemini response - remove markdown code blocks if present
      const cleanedResponse = geminiResponse
        .replace(/```json\s*/g, "")
        .replace(/```\s*/g, "")
        .trim();

      candidateProfile = JSON.parse(cleanedResponse);
      console.log("✅ Resume analysis complete");
      console.log(
        `   Name: ${candidateProfile.personalInfo?.name || candidateProfile.name}`,
      );
      console.log(
        `   Role: ${candidateProfile.personalInfo?.role || candidateProfile.role}`,
      );
      console.log(`   Experience: ${candidateProfile.experience}`);

      // Handle skills - could be object with nested arrays or direct array
      let skillsDisplay = "";
      if (candidateProfile.skills) {
        if (Array.isArray(candidateProfile.skills)) {
          skillsDisplay = candidateProfile.skills.slice(0, 3).join(", ");
        } else if (candidateProfile.skills.technical) {
          skillsDisplay = candidateProfile.skills.technical
            .slice(0, 3)
            .join(", ");
        } else {
          // Fallback: extract any skills from the object
          const allSkills = [
            ...(candidateProfile.skills.technical || []),
            ...(candidateProfile.skills.tools || []),
            ...(candidateProfile.skills.frameworks || []),
            ...(candidateProfile.skills.languages || []),
          ];
          skillsDisplay = allSkills.slice(0, 3).join(", ");
        }
      }
      console.log(`   Skills: ${skillsDisplay}`);
      console.log(
        `   Projects: ${candidateProfile.projects?.length || 0} found`,
      );
    } catch (error) {
      console.error("❌ Failed to parse Gemini response as JSON:", error);
      console.log("Raw response:", geminiResponse.substring(0, 500) + "...");

      // Fallback to LLM analysis if JSON parsing fails
      const resumeAnalyzer = new ResumeAnalyzer(
        inworldApp.apiKey,
        inworldApp.llmModelName,
        inworldApp.llmProvider,
      );
      candidateProfile = await resumeAnalyzer.analyzeResume(geminiResponse);
      console.log("✅ Fallback LLM analysis complete");
    }

    res.json({
      success: true,
      profile: candidateProfile,
    });
  } catch (error: any) {
    console.error("❌ Resume upload error:", error);
    res.status(500).json({
      error: error.message || "Failed to process resume",
    });
  }
});

// Character generation endpoint (uses Inworld's LLM infrastructure)
app.post(
  "/generate-character",
  body("description").trim().isLength({ min: 1 }),
  async (req, res) => {
    try {
      const { description } = req.body;
      const result = await generateCharacterPrompt(description);
      res.json(result);
    } catch (error: any) {
      console.error("Character generation error:", error);
      res.status(500).json({
        error: error.message || "Failed to generate character",
      });
    }
  },
);

// Voice cloning endpoint
app.post(
  "/clone-voice",
  body("audioData").isString().isLength({ min: 1 }),
  body("displayName").trim().isLength({ min: 1 }),
  async (req, res) => {
    console.log("\n🎤 VOICE CLONING");

    try {
      const { audioData, displayName, langCode = "EN_US" } = req.body;

      // Use INWORLD_API_KEY (must have write permissions for voice cloning)
      const apiKey = process.env.INWORLD_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "INWORLD_API_KEY not set" });
      }

      // Workspace is required for voice cloning (no default)
      const workspace = process.env.INWORLD_WORKSPACE;
      if (!workspace || workspace.trim() === "") {
        return res.status(500).json({
          error:
            "INWORLD_WORKSPACE is required for voice cloning. Please set it in your .env file.",
        });
      }
      const parent = `workspaces/${workspace}`;

      console.log(
        `🎤 Cloning voice: "${displayName}" for workspace: ${workspace}`,
      );

      const cloneResponse = await fetch(
        `https://api.inworld.ai/voices/v1/${parent}/voices:clone`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            displayName: displayName.trim(),
            langCode,
            voiceSamples: [
              {
                audioData,
              },
            ],
            audioProcessingConfig: { removeBackgroundNoise: false },
          }),
        },
      );

      if (!cloneResponse.ok) {
        const errorData = (await cloneResponse.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        console.error("❌ Voice clone failed:", errorData);
        return res.status(cloneResponse.status).json({
          error:
            errorData.error?.message ||
            `Voice cloning failed (${cloneResponse.status})`,
        });
      }

      const cloneData = (await cloneResponse.json()) as {
        voice?: { voiceId?: string; name?: string; displayName?: string };
        audioSamplesValidated?: Array<{
          warnings?: string[];
          errors?: Array<{ text: string }>;
        }>;
      };

      // Check for validation errors
      const errors = cloneData.audioSamplesValidated?.[0]?.errors;
      if (errors && errors.length > 0) {
        console.error("❌ Voice clone validation errors:", errors);
        return res.status(400).json({
          error: `Voice cloning validation failed: ${errors.map((e) => e.text).join(", ")}`,
        });
      }

      console.log(`✅ Voice cloned: ${cloneData.voice?.voiceId}`);

      res.json({
        voiceId: cloneData.voice?.voiceId,
        voiceName: cloneData.voice?.name,
        displayName: cloneData.voice?.displayName,
        warnings: cloneData.audioSamplesValidated?.[0]?.warnings || [],
      });
    } catch (error: any) {
      console.error("❌ Error cloning voice:", error);
      res.status(500).json({ error: error.message || "Failed to clone voice" });
    }
  },
);

server.on("upgrade", async (request, socket, head) => {
  const { pathname } = parse(request.url!);

  if (pathname === "/session") {
    webSocket.handleUpgrade(request, socket, head, (ws) => {
      webSocket.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});

server.listen(WS_APP_PORT, "0.0.0.0", async () => {
  try {
    await inworldApp.initialize();
  } catch (error) {
    console.error(error);
  }

  console.log(`Server is running on port ${WS_APP_PORT}`);
  console.log(`Access from this device: http://localhost:${WS_APP_PORT}`);
  console.log(`Access from other devices: http://<YOUR_IP>:${WS_APP_PORT}`);
});

function done() {
  console.log("Server is closing");

  inworldApp.shutdown();

  process.exit(0);
}

process.on("SIGINT", done);
process.on("SIGTERM", done);
process.on("SIGUSR2", done);
process.on("unhandledRejection", (err: Error) => {
  if (err instanceof InworldError) {
    console.error("Inworld Error: ", {
      message: err.message,
      context: err.context,
    });
  } else {
    console.error(err.message);
  }
  process.exit(1);
});
