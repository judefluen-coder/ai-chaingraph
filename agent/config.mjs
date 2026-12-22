import { resolve } from "node:path";

const command = process.execPath;
const server = resolve(import.meta.dirname, "server.mjs");
const shellQuote = value => "'" + value.replaceAll("'", "'\\''") + "'";

// Emit only; installing or merging into an existing host is the user's choice.
switch (process.argv[2]) {
  case "codex":
    console.log("codex mcp add ai-chaingraph --", shellQuote(command), shellQuote(server));
    break;
  case "workbuddy":
    console.log(JSON.stringify({ mcpServers: { "ai-chaingraph": { command, args: [server] } } }, null, 2));
    break;
  default:
    console.error("Usage: npm run --silent agent:config -- codex|workbuddy");
    process.exitCode = 1;
}
