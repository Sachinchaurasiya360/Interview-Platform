/**
 * Resume Analyzer - AI-powered resume analysis
 * Uses Inworld's RemoteLLMChatNode via a singleton graph
 */

import {
  GraphBuilder,
  RemoteLLMChatNode,
  CustomNode,
  ProcessContext,
  GraphTypes,
  Graph,
} from "@inworld/runtime/graph";

import {
  getResumeAnalysisPrompt,
  CandidateProfile,
} from "./prompts/interview_prompt_template";
import { DEFAULT_LLM_MODEL_NAME, DEFAULT_PROVIDER } from "../constants";

// Singleton graph instance - created once and reused
let resumeAnalysisGraph: Graph | null = null;
let graphInitPromise: Promise<Graph> | null = null;

// Custom node to format the prompt for resume analysis
class ResumeAnalysisPromptNode extends CustomNode {
  process(
    _context: ProcessContext,
    input: { resumeText: string },
  ): GraphTypes.LLMChatRequest {
    const prompt = getResumeAnalysisPrompt(input.resumeText);
    return new GraphTypes.LLMChatRequest({
      messages: [
        {
          role: "system",
          content:
            "You are an expert resume analyzer. Extract structured candidate information and return valid JSON.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    });
  }
}

// Initialize the singleton graph (called once)
async function initResumeAnalysisGraph(
  apiKey: string,
  llmModelName: string,
  llmProvider: string,
): Promise<Graph> {
  const promptNode = new ResumeAnalysisPromptNode({
    id: "resume-analysis-prompt-node",
  });

  const llmNode = new RemoteLLMChatNode({
    id: "resume-analysis-llm-node",
    provider: llmProvider,
    modelName: llmModelName,
    stream: false,
    textGenerationConfig: {
      maxNewTokens: 1500,
      maxPromptLength: 5000,
      repetitionPenalty: 1,
      topP: 0.9,
      temperature: 0.3, // Lower temperature for more consistent extraction
      frequencyPenalty: 0,
      presencePenalty: 0,
    },
  });

  const graphBuilder = new GraphBuilder({
    id: "resume-analysis-graph",
    apiKey,
    enableRemoteConfig: false,
  });

  graphBuilder
    .addNode(promptNode)
    .addNode(llmNode)
    .addEdge(promptNode, llmNode)
    .setStartNode(promptNode)
    .setEndNode(llmNode);

  return graphBuilder.build();
}

// Get or create the singleton graph
async function getResumeAnalysisGraph(
  apiKey: string,
  llmModelName: string,
  llmProvider: string,
): Promise<Graph> {
  // If already initialized, return it
  if (resumeAnalysisGraph) {
    return resumeAnalysisGraph;
  }

  // If initialization is in progress, wait for it
  if (graphInitPromise) {
    return graphInitPromise;
  }

  // Initialize the graph (only happens once)
  console.log("Initializing resume analysis graph (singleton)...");
  graphInitPromise = initResumeAnalysisGraph(apiKey, llmModelName, llmProvider);
  resumeAnalysisGraph = await graphInitPromise;
  console.log("✓ Resume analysis graph initialized");

  return resumeAnalysisGraph;
}

/**
 * Service for analyzing resumes using LLM
 */
export class ResumeAnalyzer {
  private apiKey: string;
  private llmModelName: string;
  private llmProvider: string;

  constructor(apiKey: string, llmModelName: string, llmProvider: string) {
    this.apiKey = apiKey;
    this.llmModelName = llmModelName;
    this.llmProvider = llmProvider;
  }

  /**
   * Analyze resume text and extract candidate profile using LLM
   */
  async analyzeResume(resumeText: string): Promise<CandidateProfile> {
    console.log("\n📄 Analyzing resume with LLM...");

    try {
      const graph = await getResumeAnalysisGraph(
        this.apiKey,
        this.llmModelName,
        this.llmProvider,
      );

      // Start the graph with the resume text
      const { outputStream } = await graph.start({ resumeText });

      // Collect the full response from the stream
      let responseText = "";
      for await (const result of outputStream) {
        const data = (result as any)?.data;
        if (typeof data === "string") {
          responseText += data;
        } else if (data?.text) {
          responseText += data.text;
        } else if (data?.content) {
          responseText += data.content;
        }
      }

      console.log("📋 LLM Response:", responseText.substring(0, 200) + "...");

      // Extract JSON from response
      let profile: CandidateProfile;
      try {
        // Try to extract JSON from response (in case LLM adds extra text)
        if (responseText.includes("{") && responseText.includes("}")) {
          responseText = responseText.slice(
            responseText.indexOf("{"),
            responseText.lastIndexOf("}") + 1,
          );
        }
        profile = JSON.parse(responseText);
      } catch (parseError) {
        console.error("Failed to parse LLM response as JSON:", parseError);
        throw new Error("LLM returned invalid JSON format");
      }

      // Validate required fields
      if (!profile.name && !profile.personalInfo?.name) {
        throw new Error("LLM response missing required name field");
      }
      if (!profile.role) {
        throw new Error("LLM response missing required role field");
      }
      if (!profile.skills) {
        throw new Error("LLM response missing required skills field");
      }

      // Set defaults for optional fields
      profile.experience = profile.experience || "Not specified";
      profile.projects = profile.projects || [];
      profile.education = profile.education || "Not specified";

      console.log("✅ Resume analysis complete");
      console.log(`   Name: ${profile.name}`);
      console.log(`   Role: ${profile.role}`);
      console.log(`   Experience: ${profile.experience}`);

      // Handle skills - could be object with nested arrays or direct array
      let skillsDisplay = "";
      if (profile.skills) {
        if (Array.isArray(profile.skills)) {
          skillsDisplay =
            profile.skills.slice(0, 5).join(", ") +
            (profile.skills.length > 5 ? "..." : "");
        } else if (typeof profile.skills === "object") {
          const allSkills = [
            ...(profile.skills.technical || []),
            ...(profile.skills.tools || []),
            ...(profile.skills.frameworks || []),
            ...(profile.skills.languages || []),
          ];
          skillsDisplay =
            allSkills.slice(0, 5).join(", ") +
            (allSkills.length > 5 ? "..." : "");
        }
      }
      console.log(`   Skills: ${skillsDisplay}`);

      return profile;
    } catch (error: any) {
      console.error("❌ Resume analysis failed:", error);
      throw new Error(`Resume analysis failed: ${error.message}`);
    }
  }
}
