/**
 * Analyzes resume files using Gemini AI
 */
export class ResumeParser {
  /**
   * Analyze resume using Gemini API
   */
  static async parseResume(buffer: Buffer, filename: string): Promise<string> {
    try {
      console.log("📄 Starting Gemini resume analysis for file:", filename);
      console.log("📄 Buffer size:", buffer.length, "bytes");

      const { GoogleGenerativeAI } = require("@google/generative-ai");

      const geminiApiKey = process.env.GEMINI_API_KEY;
      if (!geminiApiKey) {
        throw new Error("GEMINI_API_KEY environment variable is required");
      }

      const genAI = new GoogleGenerativeAI(geminiApiKey);
      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash-lite",
      });

      // Convert buffer to base64 for Gemini
      const base64Data = buffer.toString("base64");

      // Determine MIME type based on file extension
      const ext = filename.toLowerCase().split(".").pop();
      let mimeType: string;

      switch (ext) {
        case "pdf":
          mimeType = "application/pdf";
          break;
        case "docx":
          mimeType =
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          break;
        case "doc":
          mimeType = "application/msword";
          break;
        default:
          throw new Error(
            `Unsupported file format: ${ext}. Only PDF, DOC, and DOCX are supported.`,
          );
      }

      const prompt = `
        Analyze this resume thoroughly and extract ALL key information for conducting a technical interview. 

        **IMPORTANT**: Return the response as a valid JSON object with the following structure:

        {
          "personalInfo": {
            "name": "Full name",
            "email": "email address",
            "phone": "phone number",
            "location": "city, country"
          },
          "summary": "Brief professional summary in 2-3 sentences",
          "experience": [
            {
              "title": "Job title",
              "company": "Company name", 
              "duration": "Start date - End date",
              "description": "Key achievements and responsibilities",
              "technologies": ["tech1", "tech2"]
            }
          ],
          "projects": [
            {
              "name": "Project name",
              "description": "What the project does and your role",
              "technologies": ["tech1", "tech2"],
              "highlights": ["key achievement 1", "key achievement 2"]
            }
          ],
          "education": [
            {
              "degree": "Degree name",
              "institution": "University/School name",
              "year": "Graduation year or duration"
            }
          ],
          "skills": {
            "technical": ["skill1", "skill2", "skill3"],
            "tools": ["tool1", "tool2"],
            "frameworks": ["framework1", "framework2"],
            "languages": ["language1", "language2"]
          },
          "certifications": ["cert1", "cert2"],
          "overallLevel": "Beginner|Intermediate|Advanced|Senior",
          "focusAreas": ["area1", "area2", "area3"],
          "interviewTopics": ["topic1", "topic2", "topic3"]
        }

        **CRITICAL**: 
        - Extract ALL projects mentioned (personal, academic, professional)
        - Include specific technologies used in each project
        - Identify the candidate's experience level 
        - Suggest 3-5 key areas to focus the interview on
        - Return ONLY the JSON object, no additional text
      `;

      const result = await model.generateContent([
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType,
          },
        },
        prompt,
      ]);

      const response = await result.response;
      const analysisText = response.text();

      console.log(
        "📄 Gemini analysis successful, response length:",
        analysisText.length,
      );
      return analysisText;
    } catch (error: any) {
      console.error("📄 Gemini resume analysis error:", error);
      throw new Error(`Failed to analyze resume with Gemini: ${error.message}`);
    }
  }
}
