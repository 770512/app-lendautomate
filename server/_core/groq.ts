/**
 * Groq LLM Adapter - Free/Low-Cost LLM Provider
 * 
 * Groq provides fast, free inference with OpenAI-compatible API
 * Setup: Sign up at https://console.groq.com and get your API key
 */

import {
  Message,
  Tool,
  ToolChoice,
  InvokeResult,
  ResponseFormat,
  OutputSchema,
  TextContent,
  ImageContent,
  FileContent,
  MessageContent,
} from "./llm";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "llama-3.3-70b-versatile";

export interface GroqConfig {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

const normalizeContentPart = (
  part: MessageContent
): TextContent | ImageContent | FileContent => {
  if (typeof part === "string") {
    return { type: "text", text: part };
  }
  if (part.type === "text") return part;
  if (part.type === "image_url") return part;
  if (part.type === "file_url") return part;
  throw new Error("Unsupported message content part");
};

const normalizeMessage = (message: Message) => {
  const { role, name, tool_call_id } = message;

  if (role === "tool" || role === "function") {
    const content = Array.isArray(message.content)
      ? message.content
          .map((part) =>
            typeof part === "string" ? part : JSON.stringify(part)
          )
          .join("\n")
      : typeof message.content === "string"
        ? message.content
        : JSON.stringify(message.content);

    return { role, name, tool_call_id, content };
  }

  const contentArray = Array.isArray(message.content)
    ? message.content
    : [message.content];
  const contentParts = contentArray.map(normalizeContentPart);

  if (contentParts.length === 1 && contentParts[0].type === "text") {
    return { role, name, content: contentParts[0].text };
  }

  return { role, name, content: contentParts };
};

const normalizeToolChoice = (
  toolChoice: ToolChoice | undefined,
  tools: Tool[] | undefined
): "none" | "auto" | { type: "function"; function: { name: string } } | undefined => {
  if (!toolChoice) return undefined;
  if (toolChoice === "none" || toolChoice === "auto") return toolChoice;

  if (toolChoice === "required") {
    if (!tools || tools.length === 0) {
      throw new Error("tool_choice 'required' needs tools");
    }
    if (tools.length > 1) {
      throw new Error("tool_choice 'required' needs a single tool");
    }
    return {
      type: "function",
      function: { name: tools[0].function.name },
    };
  }

  if ("name" in toolChoice) {
    return {
      type: "function",
      function: { name: toolChoice.name },
    };
  }

  return toolChoice;
};

const normalizeResponseFormat = ({
  responseFormat,
  response_format,
  outputSchema,
  output_schema,
}: {
  responseFormat?: ResponseFormat;
  response_format?: ResponseFormat;
  outputSchema?: OutputSchema;
  output_schema?: OutputSchema;
}): { type: "json_object" } | { type: "text" } | undefined => {
  const explicitFormat = responseFormat || response_format;
  if (explicitFormat) {
    if (explicitFormat.type === "json_schema") {
      return { type: "json_object" };
    }
    if (explicitFormat.type === "json_object" || explicitFormat.type === "text") {
      return { type: explicitFormat.type };
    }
  }

  const schema = outputSchema || output_schema;
  if (schema) {
    return { type: "json_object" };
  }

  return undefined;
};

export async function invokeGroq(
  params: {
    messages: Message[];
    tools?: Tool[];
    toolChoice?: ToolChoice;
    tool_choice?: ToolChoice;
    maxTokens?: number;
    max_tokens?: number;
    outputSchema?: OutputSchema;
    output_schema?: OutputSchema;
    responseFormat?: ResponseFormat;
    response_format?: ResponseFormat;
  },
  config?: GroqConfig
): Promise<InvokeResult> {
  const apiKey = config?.apiKey || process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const model = config?.model || DEFAULT_MODEL;
  const baseUrl = config?.baseUrl || GROQ_API_URL;

  const {
    messages,
    tools,
    toolChoice,
    tool_choice,
    maxTokens,
    max_tokens,
    outputSchema,
    output_schema,
    responseFormat,
    response_format,
  } = params;

  const payload: Record<string, unknown> = {
    model,
    messages: messages.map(normalizeMessage),
    temperature: 0.7,
    max_tokens: maxTokens || max_tokens || 2048,
  };

  if (tools && tools.length > 0) {
    payload.tools = tools;
  }

  const normalizedToolChoice = normalizeToolChoice(
    toolChoice || tool_choice,
    tools
  );
  if (normalizedToolChoice) {
    payload.tool_choice = normalizedToolChoice;
  }

  const normalizedResponseFormat = normalizeResponseFormat({
    responseFormat,
    response_format,
    outputSchema,
    output_schema,
  });
  if (normalizedResponseFormat) {
    payload.response_format = normalizedResponseFormat;
  }

  try {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Groq API error: ${response.status} ${response.statusText} – ${errorText}`
      );
    }

    return (await response.json()) as InvokeResult;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Groq invocation failed: ${error.message}`);
    }
    throw error;
  }
}

export const GROQ_MODELS = {
  LLAMA_3_3_70B: "llama-3.3-70b-versatile",
  LLAMA_3_1_70B: "llama-3.1-70b-versatile",
  LLAMA_3_1_8B: "llama-3.1-8b-instant",
  GEMMA_2_9B: "gemma2-9b-it",
} as const;

export const GROQ_MODEL_RECOMMENDATIONS = {
  chat: GROQ_MODELS.LLAMA_3_3_70B,
  documentAnalysis: GROQ_MODELS.LLAMA_3_3_70B,
  creditScoring: GROQ_MODELS.LLAMA_3_3_70B,
  complianceReport: GROQ_MODELS.LLAMA_3_3_70B,
} as const;
