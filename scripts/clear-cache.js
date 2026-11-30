const fs = require("fs");
const path = require("path");

const cachePath = path.join(process.cwd(), ".next");

try {
  fs.rmSync(cachePath, {
    recursive: true,
    force: true,
  });

  console.log("✅ Next.js cache cleared!");
} catch (error) {
  console.error("Cache cleanup failed:", error);
  process.exitCode = 1;
}