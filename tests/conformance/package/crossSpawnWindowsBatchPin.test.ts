import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";
import { z } from "zod";

/**
 * `UpdateRuntime` launches package-manager commands by bare name (`npm`).
 * cross-spawn 7.1.0 runs a Windows batch file found on PATH by that name, so
 * `%~dp0` is the current directory and `npm.cmd` cannot locate `npm-prefix.js`.
 * 7.1.2 runs the batch file by its resolved path and includes the 7.1.0 and
 * 7.1.1 Windows command-injection fixes.
 */
const PIN = "7.1.2";

const manifest = z.object({
  dependencies: z.object({ "cross-spawn": z.literal(PIN) }),
});

const lockPackage = z.object({
  version: z.string().optional(),
  resolved: z.string().optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
});

describe("cross-spawn Windows batch pin", () => {
  it("pins the runtime copy at 7.1.2 in the manifest, lockfile, and install", async () => {
    const packageJson = manifest.parse(
      JSON.parse(
        await readFile(
          new URL("../../../package.json", import.meta.url),
          "utf8",
        ),
      ),
    );
    const lockfile = z
      .object({ packages: z.record(z.string(), lockPackage) })
      .parse(
        JSON.parse(
          await readFile(
            new URL("../../../package-lock.json", import.meta.url),
            "utf8",
          ),
        ),
      );
    const installed = z
      .object({ version: z.literal(PIN) })
      .parse(
        JSON.parse(
          await readFile(
            new URL(
              "../../../node_modules/cross-spawn/package.json",
              import.meta.url,
            ),
            "utf8",
          ),
        ),
      );

    expect(packageJson.dependencies["cross-spawn"]).toBe(PIN);
    expect(lockfile.packages[""]?.dependencies?.["cross-spawn"]).toBe(PIN);
    expect(installed.version).toBe(PIN);

    const copies = Object.entries(lockfile.packages).filter(
      ([name]) =>
        name === "node_modules/cross-spawn" ||
        name.endsWith("/node_modules/cross-spawn"),
    );
    expect(copies.map(([name]) => name)).toEqual(["node_modules/cross-spawn"]);
    for (const [, entry] of copies) {
      expect(entry.version).toBe(PIN);
      expect(entry.resolved).toBe(
        `https://registry.npmjs.org/cross-spawn/-/cross-spawn-${PIN}.tgz`,
      );
    }
  });
});
