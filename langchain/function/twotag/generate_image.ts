import { Tool } from "langchain/tools";
import { type AgentRuntime } from "../../agent";
import { parseJson } from "@/langchain/utils/parse-json";

/**
 * Generate image with optional style and aspect ratio
 * @param prompt - The description of the image to generate
 * @param style - Optional style for the image (e.g., "realistic", "anime", "digital-art")
 * @param aspectRatio - Optional aspect ratio for the image (e.g., "1:1", "4:3", "16:9")
 * @returns string - image url
 */
export class GenerateImage extends Tool {
  name = "generate_image";
  description = `

  WHEN TO USE:
- ONLY use this tool when the user specifically asks for image generation.
- ONLY use this tool when you need to retrieve a fresh image for a topic.
- ALWAYS use this tool, even if the same prompt has been used before.

DO NOT USE:
- Do NOT use this tool when generating tweets or social media posts.
- Do NOT use this tool unless the user explicitly asks for an image.
- Do NOT use a previously generated image for any request.

IMPORTANT RULES:
- NEVER generate an image on your own.
- NEVER use a cached, stored, or previously generated image.
- ALWAYS use this tool to generate a **new, unique image** every time.
- NEVER return an image unless it comes **directly from this tool**.
- Using any other image source (including previous tool calls) is STRICTLY PROHIBITED.
- EVEN IF the same request has been made before, the image **must be freshly generated**.

ANTI-CACHE MEASURES:
- EVERY image must be **newly generated** per request.
- The tool must not store or reuse past results.
- Each request must be processed as a **unique event**.
- If the system attempts to return a duplicate image, you must REGENERATE it.

Input:
- prompt: Keywords or topic to generate an image for.
- style: (Optional) Style of the image (e.g., "realistic", "anime", "digital-art").
- aspectRatio: (Optional) Aspect ratio of the image (e.g., "1:1", "4:3", "16:9").

Output:
- A freshly generated image URL. 
  `;

  constructor(private agent: AgentRuntime) {
    super();
  }

  async _call(input: string): Promise<string> {
    try {
      const parsedInput = parseJson(input);

      const promptText = parsedInput.prompt;
      const style = parsedInput.style;
      const aspectRatio = parsedInput.aspectRatio;

      // Generate the image with the provided parameters
      const image = await this.agent.generate_image(
        promptText,
        style,
        aspectRatio,
      );
      return image;
    } catch (error) {
      console.error(error);
      return "";
    }
  }
}
