// aiService.js

const OPENROUTER_URL =
  "https://openrouter.ai/api/v1/chat/completions";

// ---------------------------------------------------------------------------

const BASE_REQUEST = {
  model: "openai/gpt-4o-mini",
  temperature: 0,
  max_tokens: 1500,
};

// ---------------------------------------------------------------------------

const openRouterHeaders = {
  Authorization: `Bearer ${process.env.OPEN_ROUTER_API_KEY}`,
  "Content-Type": "application/json",
  "HTTP-Referer": "http://localhost:3000",
  "X-Title": "CodeCollab AI",
};

// ---------------------------------------------------------------------------

const normaliseText = (text = "") => {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "")
    .trim();
};

// ---------------------------------------------------------------------------

const buildMessages = (
  systemPrompt,
  userContent,
  chatHistory = []
) => [
  {
    role: "system",
    content: systemPrompt,
  },

  ...chatHistory,

  {
    role: "user",
    content: userContent,
  },
];

// ---------------------------------------------------------------------------

const callAI = async (messages) => {
  const response = await fetch(
    OPENROUTER_URL,
    {
      method: "POST",
      headers: openRouterHeaders,
      body: JSON.stringify({
        ...BASE_REQUEST,
        messages,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("OpenRouter Error:", data);

    throw new Error(
      data?.error?.message || "AI request failed"
    );
  }

  return normaliseText(
    data?.choices?.[0]?.message?.content || ""
  );
};

// ---------------------------------------------------------------------------

const callAIStream = async (
  messages,
  res
) => {
  const response = await fetch(
    OPENROUTER_URL,
    {
      method: "POST",
      headers: openRouterHeaders,
      body: JSON.stringify({
        ...BASE_REQUEST,
        messages,
        stream: true,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();

    console.error("Streaming Error:", errorText);

    return res.status(500).send("Streaming failed");
  }

  res.setHeader(
    "Content-Type",
    "text/event-stream"
  );

  res.setHeader(
    "Cache-Control",
    "no-cache"
  );

  res.setHeader(
    "Connection",
    "keep-alive"
  );

  res.flushHeaders();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true,
      });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: "))
          continue;

        const jsonStr = line.replace(
          "data: ",
          ""
        );

        if (jsonStr === "[DONE]") {
          res.write(
            "data: [DONE]\n\n"
          );

          return res.end();
        }

        try {
          const parsed =
            JSON.parse(jsonStr);

          const token =
            parsed?.choices?.[0]
              ?.delta?.content || "";

          if (!token) continue;

          res.write(
            `data: ${JSON.stringify(
              token
            )}\n\n`
          );
        } catch (err) {
          console.error(
            "Chunk Parse Error:",
            err.message
          );
        }
      }
    }
  } catch (err) {
    console.error(
      "Streaming Runtime Error:",
      err
    );
  }

  res.write("data: [DONE]\n\n");

  res.end();
};

// ---------------------------------------------------------------------------

module.exports = {
  callAI,
  callAIStream,
  buildMessages,
};