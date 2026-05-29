// ============================================================================
// ES: Smoke test end-to-end: levanta el servidor MCP por stdio y llama sus
//     herramientas (rmv_list_models, rmv_health). Prueba que el router arranca
//     y responde. No requiere claves reales.
// EN: End-to-end smoke test: spawns the MCP server over stdio and calls its
//     tools (rmv_list_models, rmv_health). Proves the router boots and answers.
//     No real keys required.
// ============================================================================
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({ command: "node", args: ["server.mjs"] });
const client = new Client({ name: "rmv-smoke", version: "1.0" });
await client.connect(transport);

const tools = await client.listTools();
console.log("Tools expuestas / exposed:", tools.tools.map((t) => t.name).join(", "));

const list = await client.callTool({ name: "rmv_list_models", arguments: {} });
const rows = JSON.parse(list.content[0].text);
console.log("rmv_list_models -> roles:", rows.length);

const health = await client.callTool({ name: "rmv_health", arguments: {} });
console.log("rmv_health ->");
console.log(health.content[0].text);

await client.close();
console.log("SMOKE OK");
