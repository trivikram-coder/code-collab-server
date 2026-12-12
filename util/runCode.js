
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

// ===========================
// TEMP DIR
// ===========================
const tempDir = path.join(__dirname, "..", "temp");

if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

// ===========================
// TEMP FILE HELPER
// ===========================
const createFile = (extension, code) => {
  const file = path.join(
    tempDir,
    `main-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`
  );

  fs.writeFileSync(file, code);
  return file;
};

// ===========================
// MAIN CONTROLLER
// ===========================
const runCode = (req, res) => {
  const { language, code, input } = req.body || {};

  if (!language || !code) {
    return res.status(400).json({
      output: "language and code are required",
      status: "error",
    });
  }

  switch (language) {
    case "javascript":
      return runJavaScript(code, input, res);

    case "typescript":
      return runTypeScript(code, input, res);

    case "java":
      return runJava(code, input, res);

    case "python":
      return runPython(code, input, res);

    default:
      return res.status(400).json({
        output: "Language not supported",
        status: "error",
      });
  }
};

// ===========================
// SAFE RESPONSE
// ===========================
function sendResponse(res, statusCode, data) {
  if (res.headersSent || res.writableEnded) return;

  return res.status(statusCode).json(data);
}

// ===========================
// JAVASCRIPT
// ===========================
const runJavaScript = (code, input, res) => {
  let file;

  try {
    file = createFile("js", code);

    const child = spawn(process.execPath, [file], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    handleProcessIO(child, input, res, false, file);
  } catch (err) {
    if (file) fs.rmSync(file, { force: true });

    sendResponse(res, 500, {
      output: err.message,
      status: "error",
    });
  }
};

// ===========================
// TYPESCRIPT
// ===========================
const runTypeScript = (code, input, res) => {
  let file;

  try {
    file = createFile("ts", code);

    const child = spawn(
      "npx",
      ["ts-node", "--transpile-only", file],
      { stdio: ["pipe", "pipe", "pipe"] }
    );

    handleProcessIO(child, input, res, false, file);
  } catch (err) {
    if (file) fs.rmSync(file, { force: true });

    sendResponse(res, 500, {
      output: err.message,
      status: "error",
    });
  }
};

// ===========================
// JAVA
// ===========================
const runJava = (code, input, res) => {
  if (!/public\s+class\s+Main/.test(code)) {
    return sendResponse(res, 400, {
      output: "Error: public class Main not found",
      status: "error",
    });
  }

  const javaDir = path.join(
    tempDir,
    `java-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  try {
    fs.mkdirSync(javaDir, { recursive: true });

    fs.writeFileSync(
      path.join(javaDir, "Main.java"),
      code
    );

    const compile = spawn("javac", ["Main.java"], {
      cwd: javaDir,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let compileError = "";
    let compileFinished = false;

    compile.stderr.on("data", (d) => {
      compileError += d.toString();
    });

    compile.on("error", (err) => {
      if (compileFinished) return;
      compileFinished = true;

      fs.rmSync(javaDir, { recursive: true, force: true });

      sendResponse(res, 500, {
        output: "Java compiler error",
        details: err.message,
        status: "error",
      });
    });

    compile.on("close", (status) => {
      if (compileFinished) return;
      compileFinished = true;

      if (res.headersSent || res.writableEnded) {
        fs.rmSync(javaDir, { recursive: true, force: true });
        return;
      }

      if (status !== 0) {
        fs.rmSync(javaDir, { recursive: true, force: true });

        return sendResponse(res, 200, {
          output: simplifyJavaError(compileError),
          status: "error",
        });
      }

      let run;

      try {
        run = spawn("java", ["Main"], {
          cwd: javaDir,
          stdio: ["pipe", "pipe", "pipe"],
        });
      } catch (err) {
        fs.rmSync(javaDir, { recursive: true, force: true });

        return sendResponse(res, 500, {
          output: "Java runtime error",
          details: err.message,
          status: "error",
        });
      }

      handleProcessIO(run, input, res, false, null, javaDir);
    });
  } catch (err) {
    fs.rmSync(javaDir, { recursive: true, force: true });

    sendResponse(res, 500, {
      output: err.message,
      status: "error",
    });
  }
};

// ===========================
// PYTHON
// ===========================
const runPython = (code, input, res) => {
  let file;

  try {
    file = createFile("py", code);

    const child = spawn("python3", [file], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    handleProcessIO(child, input, res, true, file);
  } catch (err) {
    if (file) fs.rmSync(file, { force: true });

    sendResponse(res, 500, {
      output: err.message,
      status: "error",
    });
  }
};

// ===========================
// COMMON PROCESS HANDLER
// ===========================
function handleProcessIO(
  child,
  input,
  res,
  isPython = false,
  file = null,
  javaDir = null
) {
  let output = "";
  let error = "";
  let finished = false;

  const cleanup = () => {
    if (file) {
      fs.rmSync(file, { force: true });
    }

    if (javaDir) {
      fs.rmSync(javaDir, { recursive: true, force: true });
    }
  };

  const finish = (statusCode, data) => {
    if (finished) return;
    finished = true;

    cleanup();
    sendResponse(res, statusCode, data);
  };

  child.stdout.on("data", (d) => {
    output += d.toString();
  });

  child.stderr.on("data", (d) => {
    error += d.toString();
  });

  child.on("error", (err) => {
    finish(500, {
      output: "Runtime error",
      details: err.message,
      status: "error",
    });
  });

  child.on("close", (exitCode) => {
    if (finished) return;

    if (exitCode !== 0 || error) {
      return finish(200, {
        output: isPython
          ? simplifyPythonError(error)
          : error || `Process exited with code ${exitCode}`,
        status: "error",
      });
    }

    finish(200, {
      output: output || "No output",
      status: "success",
    });
  });

  try {
    child.stdin.write((input || "") + "\n");
    child.stdin.end();
  } catch (err) {
    finish(500, {
      output: "Failed to write input",
      details: err.message,
      status: "error",
    });

    if (!child.killed) {
      child.kill();
    }
  }
}

// ===========================
// ERROR HELPERS
// ===========================
function simplifyJavaError(rawError) {
  if (!rawError) return "Compilation failed";

  return (
    rawError
      .split("\n")
      .filter((line) => line.includes("error"))
      .map((line) => {
        const match = line.match(/Main\.java:(\d+): error: (.*)/);

        if (match) {
          return `Line ${match[1]}: ${match[2]}`;
        }

        return line;
      })
      .join("\n") || rawError
  );
}

function simplifyPythonError(rawError) {
  if (!rawError) return "Python error";

  const lines = rawError.split("\n");
  let lineNo = "";
  let msg = "";

  for (const line of lines) {
    const match = line.match(/line (\d+)/);

    if (match) lineNo = match[1];
    if (line.includes("Error")) msg = line.trim();
  }

  return lineNo ? `Line ${lineNo}: ${msg}` : rawError;
}

// ===========================
module.exports = runCode;
