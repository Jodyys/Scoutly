export async function extractPdf(file: Blob) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), useSystemFonts: false, verbosity: 0 });
  const timer = setTimeout(() => { void task.destroy().catch(() => {}); }, 8_000);

  try {
    const document = await task.promise;
    let text = "";
    let truncated = document.numPages > 25;
    for (let number = 1; number <= Math.min(document.numPages, 25); number++) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
        if (text.length >= 20_000) break;
      }
      page.cleanup();
      if (text.length >= 20_000) { truncated = true; break; }
      text += "\n";
    }
    return { text: text.slice(0, 20_000).trim(), truncated };
  } finally {
    clearTimeout(timer);
    await task.destroy();
  }
}
