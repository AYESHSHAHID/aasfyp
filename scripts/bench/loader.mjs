import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const rootDir = path.resolve(import.meta.dirname, "../../");

function resolvePathWithExtension(fullPath) {
  if (fs.existsSync(fullPath) && !fs.statSync(fullPath).isDirectory()) {
    return fullPath;
  }
  const extensions = [".ts", ".tsx", ".js", ".mjs", ".json"];
  for (const ext of extensions) {
    if (fs.existsSync(fullPath + ext)) {
      return fullPath + ext;
    }
  }
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
    for (const ext of extensions) {
      const idx = path.join(fullPath, "index" + ext);
      if (fs.existsSync(idx)) return idx;
    }
  }
  return fullPath;
}

export async function resolve(specifier, context, nextResolve) {
  // Handle @/ path alias
  if (specifier.startsWith("@/")) {
    const relativePath = specifier.slice(2);
    const fullPath = resolvePathWithExtension(path.join(rootDir, relativePath));
    return nextResolve(pathToFileURL(fullPath).href, context);
  }

  // Handle relative extensionless imports
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const fullPath = resolvePathWithExtension(path.resolve(parentDir, specifier));
    return nextResolve(pathToFileURL(fullPath).href, context);
  }

  return nextResolve(specifier, context);
}
