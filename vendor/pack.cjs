// Build offline resources from Tesseract.js 7.0.0, tesseract.js-core 7.0.0 and English tessdata.
const fs = require("node:fs"),
  z = require("node:zlib"),
  path = require("node:path");
const dist = path.join(
  path.dirname(require.resolve("tesseract.js/package.json")),
  "dist",
);
const core = path.dirname(require.resolve("tesseract.js-core"));
const bytes = (f) => fs.readFileSync(f).toString("base64");
const src =
  fs.readFileSync(core + "/tesseract-core-lstm.js", "utf8") +
  '\nconst factory=TesseractCore; self.TesseractCore=opts=>factory({...opts,wasmBinary:Uint8Array.from(atob("' +
  bytes(core + "/tesseract-core-lstm.wasm") +
  '"),c=>c.charCodeAt(0))});\n' +
  fs.readFileSync(dist + "/worker.min.js", "utf8");
fs.writeFileSync(
  __dirname + "/ocr.b64",
  z
    .gzipSync(JSON.stringify({ src, eng: bytes(process.argv[2]) }))
    .toString("base64"),
);
for (const name of [
  "tesseract.min.js",
  "tesseract.min.js.LICENSE.txt",
  "worker.min.js.LICENSE.txt",
])
  fs.copyFileSync(dist + "/" + name, __dirname + "/" + name);
fs.copyFileSync(core + "/LICENSE", __dirname + "/LICENSE-core");
fs.copyFileSync(
  dist + "/../LICENSE.md",
  __dirname + "/LICENSE-tesseract.js.md",
);
