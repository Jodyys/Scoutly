import { copyFile } from "node:fs/promises";

await Promise.all([
  copyFile(new URL("./manifest.json", import.meta.url), new URL("./dist/manifest.json", import.meta.url)),
  copyFile(new URL("./popup.html", import.meta.url), new URL("./dist/popup.html", import.meta.url)),
  copyFile(new URL("./popup.css", import.meta.url), new URL("./dist/popup.css", import.meta.url)),
]);
