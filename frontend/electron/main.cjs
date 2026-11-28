const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");

const isDev = process.argv.includes("--dev");
const projectRoot = path.resolve(__dirname, "../..");
const frontendDir = path.resolve(__dirname, "..");
const backendDir = path.join(projectRoot, "backend");
const backendPort = 8000;
const frontendPort = isDev ? 5173 : 4174;

let dataDir = null;
let uploadsDir = null;
let chromaDir = null;
let authDbPath = null;
let secretPath = null;
let desktopSecret = process.env.MNEMO_SECRET_KEY;

function initializeDesktopPaths() {
  dataDir = path.join(app.getPath("userData"), "data");
  uploadsDir = path.join(dataDir, "uploads");
  chromaDir = path.join(dataDir, "chroma_data");
  authDbPath = path.join(dataDir, "mnemo.db");
  secretPath = path.join(dataDir, "mnemo.secret");

  for (const directory of [dataDir, uploadsDir, chromaDir]) {
    fs.mkdirSync(directory, { recursive: true });
  }

  if (!desktopSecret) {
    if (fs.existsSync(secretPath)) {
      desktopSecret = fs.readFileSync(secretPath, "utf8").trim();
    } else {
      desktopSecret = require("crypto").randomBytes(48).toString("hex");
      fs.writeFileSync(secretPath, desktopSecret, { encoding: "utf8", mode: 0o600 });
    }
  }
}

let mainWindow = null;
let backendProcess = null;
let viteProcess = null;
let staticServer = null;

function requestJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(url, options, (response) => {
      let body = "";
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => {
        try {
          resolve({
            status: response.statusCode,
            data: body ? JSON.parse(body) : null,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on("error", reject);
    request.setTimeout(options.timeout || 5000, () => {
      request.destroy(new Error("Request timed out"));
    });
    request.end(options.body);
  });
}

function requestStatusCode(url, timeout = 1500) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      const status = response.statusCode || 0;
      response.resume();
      resolve(status);
    });
    request.on("error", reject);
    request.setTimeout(timeout, () => {
      request.destroy(new Error("Request timed out"));
    });
  });
}

async function waitForUrl(url, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const status = await requestStatusCode(url);
      if (status >= 200 && status < 500) {
        return true;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function stopProcess(processHandle) {
  if (!processHandle || processHandle.killed) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(processHandle.pid), "/t", "/f"], {
      windowsHide: true,
    });
  } else {
    processHandle.kill("SIGTERM");
  }
}

function getBackendPython() {
  if (process.platform === "win32") {
    const packagedPython = path.join(process.resourcesPath, "backend", ".venv", "Scripts", "python.exe");
    const developmentPython = path.join(backendDir, ".venv", "Scripts", "python.exe");
    if (fs.existsSync(packagedPython)) return packagedPython;
    if (fs.existsSync(developmentPython)) return developmentPython;
  }
  return process.platform === "win32" ? "python" : "python3";
}

function getDesktopBackendEnv() {
  return {
    ...process.env,
    MNEMO_DATA_DIR: dataDir,
    MNEMO_AUTH_DB_PATH: authDbPath,
    MNEMO_SECRET_KEY: desktopSecret,
    DATABASE_URL: `sqlite:///${path.join(dataDir, "mnemo_ai.db").replace(/\\/g, "/")}`,
    SQLITE_FALLBACK: "True",
    CHROMA_PATH: chromaDir,
    UPLOAD_DIR: uploadsDir,
  };
}

function getPackagedBackendExecutable() {
  const candidate = path.join(process.resourcesPath, "backend", "mnemo-backend.exe");
  return fs.existsSync(candidate) ? candidate : null;
}

function startBackend() {
  stopProcess(backendProcess);
  const packagedBackend = getPackagedBackendExecutable();
  if (packagedBackend) {
    backendProcess = spawn(
      packagedBackend,
      ["--host", "127.0.0.1", "--port", String(backendPort)],
      {
        cwd: path.dirname(packagedBackend),
        windowsHide: true,
        env: getDesktopBackendEnv(),
      },
    );
  } else {
    backendProcess = spawn(
      getBackendPython(),
      ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(backendPort)],
      {
        cwd: backendDir,
        windowsHide: true,
        env: getDesktopBackendEnv(),
      },
    );
  }
  backendProcess.stdout.on("data", (data) => console.log(`[backend] ${data}`.trim()));
  backendProcess.stderr.on("data", (data) => console.error(`[backend] ${data}`.trim()));
  backendProcess.on("exit", (code) => {
    if (code !== null && code !== 0 && mainWindow) {
      console.error(`Backend stopped unexpectedly with code ${code}`);
    }
  });
  return waitForUrl(`http://127.0.0.1:${backendPort}/api/health`);
}

function startVite() {
  viteProcess = spawn(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", "dev", "--", "--host", "127.0.0.1"],
    {
      cwd: frontendDir,
      windowsHide: true,
      shell: process.platform === "win32",
      env: { ...process.env },
    },
  );
  viteProcess.stdout.on("data", (data) => console.log(`[vite] ${data}`.trim()));
  viteProcess.stderr.on("data", (data) => console.error(`[vite] ${data}`.trim()));
  return waitForUrl(`http://127.0.0.1:${frontendPort}`);
}

const mimeTypes = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function startStaticServer() {
  const distDir = path.join(frontendDir, "dist");
  staticServer = http.createServer((request, response) => {
    const urlPath = decodeURIComponent((request.url || "/").split("?")[0]);
    let filePath = path.resolve(distDir, `.${urlPath}`);
    if (!filePath.startsWith(distDir)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }
    if (urlPath === "/" || fs.statSync(filePath, { throwIfNoEntry: false })?.isDirectory()) {
      filePath = path.join(distDir, "index.html");
    }
    fs.readFile(filePath, (error, content) => {
      if (error) {
        response.writeHead(error.code === "ENOENT" ? 404 : 500);
        response.end(error.code === "ENOENT" ? "Not found" : "Server error");
        return;
      }
      response.writeHead(200, {
        "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
      });
      response.end(content);
    });
  });
  staticServer.listen(frontendPort, "127.0.0.1");
  return waitForUrl(`http://127.0.0.1:${frontendPort}`);
}

async function checkOllama() {
  try {
    const tags = await requestJson("http://127.0.0.1:11434/api/tags", { timeout: 3000 });
    const models = tags.data?.models || [];
    const names = new Set(models.map((model) => model.name));
    return {
      available: true,
      modelInstalled: names.has("qwen3:8b") || names.has("qwen3:4b"),
      embeddingInstalled: names.has("nomic-embed-text")
        || [...names].some((name) => name.startsWith("nomic-embed-text")),
    };
  } catch {
    return { available: false, modelInstalled: false, embeddingInstalled: false };
  }
}

async function installModel(model) {
  let ollama = await findOllamaExecutable();
  if (!ollama) {
    const bundledInstaller = path.join(
      process.resourcesPath,
      "resources",
      "ollama",
      "OllamaSetup.exe",
    );
    const developmentInstaller = path.join(
      frontendDir,
      "resources",
      "ollama",
      "OllamaSetup.exe",
    );
    const installer = fs.existsSync(bundledInstaller)
      ? bundledInstaller
      : fs.existsSync(developmentInstaller)
        ? developmentInstaller
        : null;
    if (!installer) {
      throw new Error("Ollama was not found and the bundled installer is unavailable.");
    }
    await runSilentInstaller(installer);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    ollama = await findOllamaExecutable();
  }
  if (!ollama) {
    throw new Error("Ollama installation completed, but its executable was not found.");
  }
  return new Promise((resolve, reject) => {
    const pull = spawn(ollama, ["pull", model], {
      windowsHide: true,
    });
    let output = "";
    pull.stdout.on("data", (data) => {
      output += data.toString();
    });
    pull.stderr.on("data", (data) => {
      output += data.toString();
    });
    pull.on("error", reject);
    pull.on("exit", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`Ollama could not install ${model}.`));
    });
  });
}

async function findOllamaExecutable() {
  const candidates = [
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "Ollama", "ollama.exe"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function runSilentInstaller(installer) {
  return new Promise((resolve, reject) => {
    const processHandle = spawn(
      installer,
      ["/SILENT", "/NORESTART"],
      { windowsHide: true },
    );
    processHandle.on("error", reject);
    processHandle.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Ollama installer exited with code ${code}.`));
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 650,
    title: "Mnemo AI",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL(`http://127.0.0.1:${frontendPort}`);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("desktop:get-status", async () => {
  const ollama = await checkOllama();
  let backendReady = false;
  try {
    backendReady = await waitForUrl(`http://127.0.0.1:${backendPort}/api/health`, 3000);
  } catch {}
  return { ollama, backendReady };
});

ipcMain.handle("desktop:install-model", async (_, model) => {
  if (!["qwen3:8b", "qwen3:4b", "nomic-embed-text"].includes(model)) {
    throw new Error("Unsupported model.");
  }
  await installModel(model);
  return checkOllama();
});

ipcMain.handle("desktop:restart-backend", async () => {
  return startBackend();
});

app.whenReady().then(async () => {
  initializeDesktopPaths();
  let backendReady = false;
  try {
    backendReady = await startBackend();
  } catch (error) {
    console.error(error);
  }
  if (!backendReady) {
    await dialog.showMessageBox({
      type: "error",
      title: "Mnemo AI - Backend unavailable",
      message: "The Mnemo AI backend could not start.",
      detail: "Check that Python dependencies are installed and restart Mnemo AI.",
    });
  }

  if (isDev) {
    await startVite();
  } else {
    await startStaticServer();
  }

  createWindow();

  const ollama = await checkOllama();
  if (!ollama.available) {
    dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Ollama is not ready",
      message: "Mnemo AI could not reach Ollama.",
      detail: "Install Ollama and restart Mnemo AI. Local models will not run until Ollama is available.",
    });
  } else if (!ollama.modelInstalled || !ollama.embeddingInstalled) {
    dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Local models are missing",
      message: "Ollama is reachable, but required models are missing.",
      detail: "Use the AI Model Management section in Settings, or install qwen3:8b (or qwen3:4b) and nomic-embed-text.",
    });
  }
});

app.on("window-all-closed", () => {
  stopProcess(viteProcess);
  stopProcess(backendProcess);
  if (staticServer) staticServer.close();
  app.quit();
});

app.on("before-quit", () => {
  stopProcess(viteProcess);
  stopProcess(backendProcess);
  if (staticServer) staticServer.close();
});
