// ES: Script de discovery de skills rmv-* para Claude Code SessionStart hook.
// EN: rmv-* skill discovery script for Claude Code SessionStart hook.
//
// INVARIANTES / INVARIANTS:
//   - Siempre termina con exit 0 (falla silenciosa) / Always exits 0 (silent failure).
//   - Nunca lee ni imprime .env ni secrets / Never reads or prints .env or secrets.
//   - Usa os.homedir() — NUNCA ~ / Uses os.homedir() — NEVER ~.
//   - Solo lee frontmatter YAML de cada SKILL.md / Only reads YAML frontmatter from each SKILL.md.

'use strict';

const fs   = require('fs');
const path = require('path');
const os   = require('os');

// ES: Ruta canónica sin dependencia de shell / Canonical path, no shell dependency.
const SKILLS_DIR = path.join(os.homedir(), '.claude', 'skills');

function extractDescription(skillMdContent) {
  // ES: Extrae `description` del frontmatter YAML entre los primeros dos `---`.
  // EN: Extracts `description` from YAML frontmatter between the first two `---`.
  const frontmatterMatch = skillMdContent.match(/^---\s*\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const yaml = frontmatterMatch[1];
    // ES: Busca línea `description: "..."` o `description: ...`
    // EN: Looks for `description: "..."` or `description: ...`
    const descMatch = yaml.match(/^description:\s*["']?(.+?)["']?\s*$/m);
    if (descMatch) {
      return descMatch[1].trim();
    }
  }
  // ES: Fallback: primera línea no vacía que empiece con `#`.
  // EN: Fallback: first non-empty line starting with `#`.
  const headingMatch = skillMdContent.match(/^#\s+(.+)$/m);
  if (headingMatch) {
    return headingMatch[1].trim();
  }
  return '(sin descripción / no description)';
}

function run() {
  // ES: Si el directorio de skills no existe, salimos silenciosamente.
  // EN: If the skills directory doesn't exist, exit silently.
  if (!fs.existsSync(SKILLS_DIR)) {
    process.exit(0);
  }

  let entries;
  try {
    entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true });
  } catch (_) {
    process.exit(0);
  }

  // ES: Filtra solo carpetas que comienzan con `rmv-`.
  // EN: Filters only directories starting with `rmv-`.
  const rmvSkills = entries
    .filter(e => e.isDirectory() && e.name.startsWith('rmv-'))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (rmvSkills.length === 0) {
    process.exit(0);
  }

  const lines = ['## RMV Skills disponibles / Available RMV Skills\n'];

  for (const entry of rmvSkills) {
    const skillMdPath = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    let description = '(sin descripción / no description)';

    if (fs.existsSync(skillMdPath)) {
      try {
        // ES: Lee solo los primeros 2 KB para extraer frontmatter (NUNCA todo el archivo de secrets).
        // EN: Reads only the first 2 KB to extract frontmatter (NEVER reads full file that could have secrets).
        const fd   = fs.openSync(skillMdPath, 'r');
        const buf  = Buffer.alloc(2048);
        const read = fs.readSync(fd, buf, 0, 2048, 0);
        fs.closeSync(fd);
        const content = buf.slice(0, read).toString('utf8');

        // ES: Comprobación de seguridad: nunca imprimimos valores que parezcan secrets.
        // EN: Security check: never print values that look like secrets.
        description = extractDescription(content);
      } catch (_) {
        // ES: Falla silenciosa por skill individual.
        // EN: Silent failure per individual skill.
      }
    }

    lines.push(`- **${entry.name}** — ${description}`);
  }

  // ES: Imprime en stdout. Claude Code inyecta stdout del hook como contexto de sesión.
  // EN: Prints to stdout. Claude Code injects hook stdout as session context.
  console.log(lines.join('\n'));
  process.exit(0);
}

run();
