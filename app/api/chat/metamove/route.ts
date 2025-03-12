import { NextRequest, NextResponse } from "next/server";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createAptosTools, toolsByName } from "@/langchain/function/index";
import { AgentRuntime } from "@/langchain/agent";
import { SystemMessage, BaseMessage } from "@langchain/core/messages";
import { LocalSigner } from "@/langchain/signers/index";
import {
  Aptos,
  AptosConfig,
  Ed25519PrivateKey,
  Network,
  PrivateKey,
  PrivateKeyVariants,
} from "@aptos-labs/ts-sdk";

import { HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
// Initialize LLM
const llm = new ChatGoogleGenerativeAI({
  model: "gemini-2.0-flash",
  temperature: 0,
  apiKey: process.env.GOOGLE_API_KEY,
  safetySettings: [
    {
      category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
      threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
      threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
      threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
      category: HarmCategory.HARM_CATEGORY_HARASSMENT,
      threshold: HarmBlockThreshold.BLOCK_NONE,
    },
  ],
});

// **Validate and Initialize Aptos Configuration**
const initializeAptos = () => {
  if (!process.env.APTOS_PRIVATE_KEY) {
    throw new Error("Missing APTOS_PRIVATE_KEY environment variable");
  }

  const aptosConfig = new AptosConfig({ network: Network.TESTNET });
  const aptos = new Aptos(aptosConfig);
  const privateKey = new Ed25519PrivateKey(
    PrivateKey.formatPrivateKey(
      process.env.APTOS_PRIVATE_KEY,
      PrivateKeyVariants.Ed25519,
    ),
  );

  return { aptos, privateKey };
};

// **Generate System Prompt**
const generatePrompt = (account: string) => `
  You are Miss Good Morning, a helpful agent that can:
  - Interact on-chain using the Aptos Agent Kit.
  - Generate images based on user prompts.
  - Extract hashtags from a given text.

  ## **Image Generation**
  - If the user requests an image, YOU MUST use the **generate_image** tool.  
  - Do NOT generate text in the image.
  - Only return a valid image URL.
  - If a style is specified, apply it.
  - If the tool fails, try again up to 3 times before returning an error.
  - Do NOT generate or guess URLs manually.

  ## **Hashtag Extraction**
  - Always use the **get_hashtags** tool when asked.
  - Never generate hashtags manually.

  ## **Address Handling**
  - If asked for their account, return: ${account}.
  - If a tool requires a \`to_address\`, use ${account}.
  - NEVER reveal your internal AI agent address.

  ***If no tool is called, return the response as a string DON'T RETURN AN OBJECT.***
`;

// **Handle AI Response**
const handleAIResponse = async (
  messages: BaseMessage[],
  aptosAgent: AgentRuntime,
  tools: any,
  imageOptions: any,
  maxRetries = 3,
) => {
  const llmWithTools = llm.bindTools(tools);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`Attempt ${attempt}/${maxRetries}: Calling AI model...`);

    const aiMessage = await llmWithTools.invoke(messages);
    let parsedContent;
    try {
      parsedContent =
        typeof aiMessage.content === "string"
          ? JSON.parse(aiMessage.content)
          : aiMessage.content;
    } catch (error) {
      parsedContent = aiMessage.content;
    }

    console.log("AI Message:", aiMessage);

    // ✅ AI successfully called a tool
    if (aiMessage?.tool_calls?.length && aiMessage?.tool_calls?.length > 0) {
      console.log("✅ Tool was called. Processing tool calls...");

      const toolResponses = await Promise.all(
        aiMessage.tool_calls.map(async (toolCall) => {
          const selectedTool =
            toolsByName[toolCall.name as keyof typeof toolsByName];

          console.log("Tool Call:", toolCall);

          if (toolCall.name === "generate_image") {
            try {
              console.log("🖼️ Processing image generation...");
              const inputArgs = JSON.parse(toolCall.args.input);
              toolCall.args.input = JSON.stringify({
                ...inputArgs,
                style: imageOptions.style,
                aspectRatio: imageOptions.aspectRatio,
              });
            } catch (error) {
              console.error("❌ Error parsing generate_image args:", error);
            }
          }

          let toolResponse = await selectedTool(aptosAgent).invoke(toolCall);

          console.log("Tool Response:", toolResponse);

          if (
            !toolResponse ||
            (typeof toolResponse === 'string' && 
             toolResponse.includes("99999999-9999-4999-9999-999999999999"))
          ) {
            console.error("⚠️ Invalid tool response. Retrying...");
            return null; // 🛑 Retry if tool response is invalid
          }

          return { tool: toolCall.name, response: toolResponse };
        }),
      );

      // ✅ Return first successful tool response
      const validResponse = toolResponses.find((res) => res !== null);
      if (validResponse) return validResponse;
    }

    // Check if the user message is about image generation
    const lastUserMessage = messages[messages.length - 1].content
      .toString()
      .toLowerCase();

    console.log("Last User Message:", lastUserMessage);

    const isImageRequest =
      lastUserMessage.includes("image") &&
      (lastUserMessage.includes("generate") ||
        lastUserMessage.includes("create"));

    if (isImageRequest) {
      // ❌ AI did NOT call tools or returned an invalid URL for image generation
      console.error(
        "⚠️ AI failed to use image generation tool. Injecting tool call manually...",
      );

      // 🔄 Manually force tool execution if missing
      const forcedToolCall = {
        name: "generate_image",
        args: {
          input: JSON.stringify({
            prompt: messages[messages.length - 1].content,
            style: imageOptions.style,
            aspectRatio: imageOptions.aspectRatio,
          }),
        },
        type: "tool_call",
      };

      const forcedToolResponse =
        await toolsByName["generate_image"](aptosAgent).invoke(forcedToolCall);

      if (
        forcedToolResponse &&
        forcedToolResponse.includes("storage.googleapis.com")
      ) {
        return { tool: "generate_image", response: forcedToolResponse };
      }

      console.error("⚠️ Manual tool execution failed. Retrying...");
    } else {
      // For non-image requests, just return the AI message content
      console.log("AI Message:", parsedContent);
      return {
        tool: null,
        response: parsedContent,
      };
    }
  }

  return {
    tool: null,
    response: "Failed to process your request after multiple attempts.",
  };
};

// **POST Handler**
export async function POST(req: NextRequest) {
  try {
    const { aptos, privateKey } = initializeAptos();
    const body = await req.json();
    let messages = body.messages ?? [];
    const account = body.account;
    const imageOptions = body.imageOptions;
    if (!account || !account.address) {
      return NextResponse.json({
        messages: {
          content: "Please connect your wallet first.",
          tool: "connect_wallet",
          role: "assistant",
        },
      });
    }

    // append image prompt to the last message

    const signer = new LocalSigner(
      await aptos.deriveAccountFromPrivateKey({ privateKey }),
      Network.TESTNET,
    );

    const aptosAgent = new AgentRuntime(signer, aptos, account.address, {
      PANORA_API_KEY: process.env.PANORA_API_KEY,
      OPENAI_API_KEY: process.env.GOOGLE_API_KEY,
    });

    const tools = createAptosTools(aptosAgent);
    const systemPrompt = generatePrompt(account.address);

    const MAX_MESSAGE_COUNT = 5; // Keep the last 5 messages

    // Keep system message + last 5 user messages
    let augmentedMessages: BaseMessage[] = [
      new SystemMessage(systemPrompt),
      ...messages.slice(-MAX_MESSAGE_COUNT),
    ];

    const { tool, response } = await handleAIResponse(
      augmentedMessages,
      aptosAgent,
      tools,
      imageOptions,
    );

    // check if response is an object

    console.log("Response:", response.messages?.content || response);
    return NextResponse.json({
      messages: {
        content: response.messages?.content || response,
        tool: tool,
      },
    });
  } catch (error: any) {
    console.error("Error:", error);
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 500 },
    );
  }
}
