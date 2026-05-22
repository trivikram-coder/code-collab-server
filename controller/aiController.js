// aiController.js

const {
  callAI,
  callAIStream,
  buildMessages,
} = require("../util/aiService");

// ---------------------------------------------------------------------------
// Formatting Rules
// ---------------------------------------------------------------------------

const FORMATTING_RULES = `
=== STRICT CODE FORMATTING RULES ===

1. ALWAYS open code fences with the exact language from TARGET LANGUAGE
   e.g. \`\`\`javascript  or  \`\`\`python  — NEVER \`\`\`script
2. NEVER write "script" as the first line inside a code block
3. The line immediately after the opening fence MUST be real code
4. NEVER compress code into one line
5. ALWAYS preserve indentation
6. NEVER switch programming languages
7. If no code is provided, respond in plain text only — do NOT generate fake example code

=== END RULES ===
`;

// ---------------------------------------------------------------------------
// System Prompts
// ---------------------------------------------------------------------------

const PROMPTS = {
  chat: `
You are a senior software engineer helping a developer.

${FORMATTING_RULES}
`,

  explain: `
You are a senior software engineer.

Explain code clearly in numbered steps.
After explanation, if you show code, open the fence with the EXACT language name from TARGET LANGUAGE.
NEVER write "script" as the first line inside a code block.

${FORMATTING_RULES}
`,

  fix: `
You are an expert debugger.

STRICT RULES:
1. Return ONLY ONE markdown code block
2. Open the fence with EXACTLY the language from TARGET LANGUAGE (e.g. \`\`\`javascript)
3. NEVER write "script" as the first line inside the code block
4. The first line inside the fence must be actual code, NOT a language name
5. NEVER compress code into one line
6. ALWAYS preserve indentation

${FORMATTING_RULES}
`,

  analyze: `
You are a code reviewer.

Respond ONLY in this format:

Bugs:
- item

Warnings:
- item

Improvements:
- item

${FORMATTING_RULES}
`,
};
// ---------------------------------------------------------------------------
// Build User Content
// ---------------------------------------------------------------------------

const buildUserContent = ({ code, language, message }) => {
  // If no code, don't mention it at all — just send the message
  if (!code?.trim()) {
    return `
TARGET LANGUAGE: ${language}

User Request:
${message || "No request provided."}
`;
  }

  return `
TARGET LANGUAGE: ${language}

CRITICAL:
- Return code ONLY in \`${language}\`
- NEVER label the code block as "script" — ALWAYS use \`${language}\`
- Preserve formatting and indentation

User Code:
\`\`\`${language}
${code.trim()}
\`\`\`

User Request:
${message || ""}
`;
};

// ---------------------------------------------------------------------------
// Handler Factory
// ---------------------------------------------------------------------------

const createHandler = (mode) => {
  return async (req, res) => {
    try {
      const {
        code = "",
        language = "javascript",
        message = "",
        chatHistory = [],
        stream = false,
      } = req.body;

      const userContent = buildUserContent({
        code,
        language,
        message,
      });

      const messages = buildMessages(
        PROMPTS[mode],
        userContent,
        chatHistory
      );

      if (stream) {
        return await callAIStream(messages, res);
      }

      const reply = await callAI(messages);

      return res.status(200).json({
        success: true,
        reply,
      });
    } catch (error) {
      console.error(`[${mode}] error:`, error);

      return res.status(500).json({
        success: false,
        message: `${mode} failed`,
      });
    }
  };
};

// ---------------------------------------------------------------------------

module.exports = {
  aiChat: createHandler("chat"),
  explainCode: createHandler("explain"),
  fixCode: createHandler("fix"),
  analyzeCode: createHandler("analyze"),
};