import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getStorageDir } from "./env";

function resolveSafePath(relativePath: string) {
  const root = getStorageDir();
  const target = path.resolve(root, relativePath);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid storage path");
  }
  return target;
}

export async function savePrivateFile(relativePath: string, bytes: Uint8Array) {
  const target = resolveSafePath(relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
}

export async function readPrivateFile(relativePath: string): Promise<Buffer | null> {
  try {
    return await readFile(resolveSafePath(relativePath));
  } catch {
    return null;
  }
}

export async function deletePrivateFiles(relativePaths: string[]): Promise<boolean> {
  let ok = true;
  for (const rel of relativePaths) {
    try {
      await unlink(resolveSafePath(rel));
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) {
        ok = false;
      }
    }
  }
  return ok;
}
