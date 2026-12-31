import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { JURO_MODEL_REGISTRY } from "../src/engine/world/modelRegistry";

describe("Soft-Clay .glb Asset Pipeline", () => {
  it("memastikan seluruh aset .glb aktif tersedia di public/models dengan header glTF valid dan sesuai anggaran ukuran", () => {
    const enabledAssets = Object.values(JURO_MODEL_REGISTRY).filter((spec) => spec.enabled);
    expect(enabledAssets.length).toBeGreaterThanOrEqual(3);

    for (const spec of enabledAssets) {
      const diskPath = join(process.cwd(), "public", spec.url.replace(/^\//, ""));
      expect(existsSync(diskPath), `File tidak ditemukan: ${diskPath}`).toBe(true);

      const bytes = readFileSync(diskPath);
      const magic = bytes.subarray(0, 4).toString("ascii");
      expect(magic, `Header glTF tidak valid pada ${spec.url}`).toBe("glTF");

      const sizeKb = statSync(diskPath).size / 1024;
      expect(sizeKb, `${spec.url} melebihi batas ${spec.maxFileKbBudget} KB`).toBeLessThanOrEqual(
        spec.maxFileKbBudget
      );
    }
  });
});
