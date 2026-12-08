import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const INVENTORY_PATH = path.join(REPO_ROOT, "data", "inventory.json");

function main() {
  const args = process.argv.slice(2);
  const id = args.find((a) => !a.startsWith("--"));
  if (!id) {
    console.error("Usage: node scripts/set-stock.mjs <product_id> --stock=<n> [--price=<p>]");
    process.exit(1);
  }

  const inv = JSON.parse(fs.readFileSync(INVENTORY_PATH, "utf8"));
  if (!inv.items[id]) {
    console.error(`Unknown product ID: ${id}`);
    process.exit(1);
  }

  for (const arg of args) {
    if (arg.startsWith("--stock=")) {
      const s = Number(arg.split("=")[1]);
      if (!Number.isInteger(s) || s < 0) throw new Error("Invalid stock value");
      inv.items[id].stock = s;
    }
    if (arg.startsWith("--price=")) {
      const p = Number(arg.split("=")[1]);
      if (!Number.isFinite(p) || p <= 0) throw new Error("Invalid price value");
      inv.items[id].price = p;
    }
  }

  inv.updatedAt = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(INVENTORY_PATH, JSON.stringify(inv, null, 2) + "\n", "utf8");
  execSync("node scripts/sync-catalog.mjs", { cwd: REPO_ROOT, stdio: "inherit" });
  execSync("node scripts/validate-store.mjs", { cwd: REPO_ROOT, stdio: "inherit" });
}

main();
