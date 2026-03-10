import { describe, it, expect } from "vitest";
import { invokeGroq } from "./groq";

describe("Groq API Key Validation", () => {
  it("should validate Groq API key by making a simple API call", async () => {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      throw new Error(
        "GROQ_API_KEY is not set. Please set the environment variable."
      );
    }

    // Make a simple API call to validate the key
    const response = await invokeGroq(
      {
        messages: [
          {
            role: "user",
            content: "Say 'Groq API key is valid' in exactly 5 words.",
          },
        ],
        max_tokens: 50,
      },
      {
        apiKey,
        model: "llama-3.3-70b-versatile",
      }
    );

    // Verify response structure
    expect(response).toBeDefined();
    expect(response.choices).toBeDefined();
    expect(response.choices.length).toBeGreaterThan(0);
    expect(response.choices[0].message).toBeDefined();
    expect(response.choices[0].message.content).toBeDefined();

    const content = response.choices[0].message.content;
    console.log("✅ Groq API Key Validation Successful!");
    console.log("Response:", content);

    // Verify we got a meaningful response
    expect(typeof content).toBe("string");
    expect(content.length).toBeGreaterThan(0);
  });
});
