/** Analyze the shipped dashboard script without executing it or its configuration. */

import { lstat, open, realpath, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ARTIFACT = "spatial/app.js";
const CONFIG = fileURLToPath(new URL("./eslint.config.mjs", import.meta.url));
const MAX_SOURCE_BYTES = 2 * 1024 * 1024;
const MAX_RESULTS = 5_000;

class ScanError extends Error {}

async function loadDashboard(sourceDir) {
  const spatial = join(sourceDir, "spatial");
  const script = join(spatial, "app.js");
  const folder = await lstat(spatial);
  const file = await lstat(script);
  if (!folder.isDirectory() || !file.isFile() || file.size === 0 || file.size > MAX_SOURCE_BYTES) {
    throw new ScanError("The published dashboard script is missing, linked, or outside the size limit.");
  }
  const handle = await open(script, "r");
  try {
    const size = (await handle.stat()).size;
    if (size !== file.size) {
      throw new ScanError("The dashboard script changed during analysis preparation.");
    }
    const buffer = Buffer.alloc(size + 1);
    let read = 0;
    while (read < buffer.length) {
      const { bytesRead } = await handle.read(buffer, read, buffer.length - read, read);
      if (bytesRead === 0) break;
      read += bytesRead;
    }
    if (read !== size) {
      throw new ScanError("The dashboard script changed during analysis preparation.");
    }
    return { script, text: new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, read)) };
  } finally {
    await handle.close();
  }
}

function toSarif(messages, metadata, version) {
  const ruleIds = [...new Set(messages.map(message => message.ruleId))].sort();
  const ruleIndices = new Map(ruleIds.map((rule, index) => [rule, index]));
  const rules = ruleIds.map(id => {
    const docs = metadata[id]?.docs;
    if (!docs?.description || !docs?.url) {
      throw new ScanError("ESLint did not identify the rule behind a result.");
    }
    return { id, shortDescription: { text: docs.description }, helpUri: docs.url };
  });
  const results = messages.map(message => ({
    ruleId: message.ruleId,
    ruleIndex: ruleIndices.get(message.ruleId),
    level: message.severity === 2 ? "error" : "warning",
    message: { text: message.message },
    locations: [{
      physicalLocation: {
        artifactLocation: { uri: ARTIFACT },
        region: { startLine: message.line, startColumn: message.column },
      },
    }],
  }));
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: { name: "ESLint", semanticVersion: version, informationUri: "https://eslint.org/", rules } },
      automationDetails: { id: "published-windows/javascript/" },
      columnKind: "utf16CodeUnits",
      results,
    }],
  };
}

async function main() {
  const { values } = parseArgs({
    options: { "source-dir": { type: "string" }, "sarif-out": { type: "string" } },
  });
  if (!values["source-dir"] || !values["sarif-out"]) {
    throw new ScanError("Provide --source-dir and --sarif-out to scan the published dashboard script.");
  }
  const sourceDir = await realpath(values["source-dir"]);
  const { script, text } = await loadDashboard(sourceDir);
  const { ESLint } = await import("eslint");
  const scanner = new ESLint({
    cwd: sourceDir,
    overrideConfigFile: CONFIG,
    allowInlineConfig: false,
    cache: false,
    fix: false,
    ignore: false,
  });
  const results = await scanner.lintText(text, { filePath: script });
  if (results.length !== 1 || results[0].filePath !== script || results[0].fatalErrorCount) {
    throw new ScanError("ESLint did not complete analysis of the dashboard script.");
  }
  const { messages } = results[0];
  if (messages.length > MAX_RESULTS || messages.some(message => message.fatal || !message.ruleId
      || !Number.isInteger(message.line) || message.line < 1
      || !Number.isInteger(message.column) || message.column < 1)) {
    throw new ScanError("ESLint reported an analysis error or exceeded the result limit.");
  }
  const sarif = toSarif(messages, scanner.getRulesMetaForResults(results), ESLint.version);
  await writeFile(resolve(values["sarif-out"]), JSON.stringify(sarif), { encoding: "utf8", flag: "wx" });
  console.log(`Scanned 1 JavaScript file. ${messages.length} ${messages.length === 1 ? "result" : "results"}.`);
}

main().catch(error => {
  console.error(error instanceof ScanError ? error.message : "The JavaScript release scan could not be completed.");
  process.exitCode = 1;
});
