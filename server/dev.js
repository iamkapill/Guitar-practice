import net from "node:net";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const server = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(server, "..");
const client = path.join(root, "client");

async function availablePort(start, host) {
  for (let port = start; port < start + 100; port += 1) {
    const available = await new Promise((resolve) => {
      const probe = net.createServer();
      probe.once("error", () => resolve(false));
      const onListening = () => probe.close(() => resolve(true));
      if (host) probe.listen(port, host, onListening);
      else probe.listen(port, onListening);
    });
    if (available) return port;
  }
  throw new Error(`No available port found starting at ${start}.`);
}

const [apiPort, webPort] = await Promise.all([
  availablePort(3101),
  availablePort(5180, "0.0.0.0"),
]);
const vitePath = path.join(client, "node_modules", "vite", "bin", "vite.js");
const children = [
  spawn(process.execPath, [path.join(server, "index.js")], {
    cwd: server,
    env: { ...process.env, PORT: String(apiPort) },
    stdio: "inherit",
  }),
  spawn(
    process.execPath,
    [vitePath, "--host", "0.0.0.0", "--port", String(webPort), "--strictPort"],
    {
      cwd: client,
      env: { ...process.env, VITE_API_PORT: String(apiPort) },
      stdio: "inherit",
    },
  ),
];

console.log(`Tonewood is starting at http://localhost:${webPort}/`);
console.log(`API listening on http://localhost:${apiPort}/`);
console.log(
  "Keep this terminal open while using the app. Press Ctrl+C to stop both servers.",
);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) if (!child.killed) child.kill("SIGTERM");
  setTimeout(() => process.exit(code), 100).unref();
}

for (const child of children) {
  child.once("error", (error) => {
    console.error("Could not start a Tonewood service:", error.message);
    shutdown(1);
  });
  child.once("exit", (code) => {
    if (!shuttingDown && code !== 0) shutdown(code || 1);
  });
}

process.once("SIGINT", () => shutdown(0));
process.once("SIGTERM", () => shutdown(0));
