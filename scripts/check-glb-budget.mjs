import { readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const MODELS_DIR = join(process.cwd(), "public", "models");
const MAX_PROP_KB = 150;
const MAX_LANDMARK_KB = 250;

function walkGlbFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkGlbFiles(full, out);
    } else if (entry.name.toLowerCase().endsWith(".glb")) {
      out.push(full);
    }
  }
  return out;
}

const files = walkGlbFiles(MODELS_DIR);
if (files.length === 0) {
  console.log("[AssetsAudit] Belum ada file .glb di public/models/ (mode prosedural aktif). OK.");
  process.exit(0);
}

let violations = 0;
for (const file of files) {
  const rel = relative(MODELS_DIR, file).replace(/\\/g, "/");
  const sizeKb = statSync(file).size / 1024;
  const limitKb = rel.startsWith("landmarks/") ? MAX_LANDMARK_KB : MAX_PROP_KB;
  const status = sizeKb > limitKb ? "MELEBIHI BATAS" : "OK";
  if (sizeKb > limitKb) violations += 1;
  console.log(`[AssetsAudit] ${rel}: ${sizeKb.toFixed(1)} KB (batas ${limitKb} KB) -> ${status}`);
}

if (violations > 0) {
  console.error(`[AssetsAudit] ${violations} aset .glb melebihi anggaran performa mobile. Kompres ulang dengan gltfpack -cc.`);
  process.exit(1);
}

console.log(`[AssetsAudit] ${files.length} aset .glb lulus anggaran ukuran mobile.`);
