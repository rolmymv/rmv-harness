// ============================================================================
// ES: Dry-run del CICLO MIXTO. Simula al orquestador ruteando un rol NO-Claude
//     (rmv-documentation -> Ollama) a través del router MCP. Los roles Claude
//     (Charter, spec) ya vienen resueltos e inyectados como context bundle.
// EN: MIXED-CYCLE dry-run. Simulates the orchestrator routing a NON-Claude role
//     (rmv-documentation -> Ollama) through the MCP router. Claude roles
//     (Charter, spec) arrive pre-resolved and injected as a context bundle.
// ============================================================================
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// ES: Charter (viaja SIEMPRE). EN: Charter (always travels).
const charter = `PROJECT: demo-emailvalidator
OBJECTIVE: Proveer una función que valide formato de email.
DEFINITION OF DONE: función pura + tests; documentación de uso.`;

// ES: Slice de spec producido por rmv-requirements (rol Claude). EN: spec slice from rmv-requirements (Claude role).
const spec = `FEATURE: isValidEmail(email: string): boolean
ACCEPTANCE CRITERIA:
- true para "a@b.com"; false para "a@", "ab.com", "".
- sin dependencias externas.`;

const role = "rmv-documentation"; // ES: rol ruteado a Ollama / EN: role routed to Ollama
const system = "Sos el rol RMV de documentación. Generá docs concisos para humanos. / You are the RMV documentation role. Produce concise human docs.";
const prompt = "Escribí una sección README breve (máx 8 líneas) para esta feature. / Write a short README section (max 8 lines) for this feature.";

const transport = new StdioClientTransport({ command: "node", args: ["server.mjs"] });
const client = new Client({ name: "rmv-dryrun", version: "1.0" });
await client.connect(transport);

console.log(`[orquestador] ruteando rol ${role} (no-Claude) via rmv_invoke...`);
const t0 = Date.now();
const res = await client.callTool(
  {
    name: "rmv_invoke",
    arguments: { role, system, context: `${charter}\n\n${spec}`, prompt },
  },
  undefined,
  { timeout: 280000 } // ES: gemma4 puede tardar en cargar / EN: gemma4 may take time to load
);
const secs = ((Date.now() - t0) / 1000).toFixed(1);

console.log(`\n--- SALIDA rmv-documentation (Ollama/gemma4) en ${secs}s ---\n`);
console.log(res.content[0].text);
console.log(`\n--- isError: ${res.isError ?? false} ---`);

await client.close();
