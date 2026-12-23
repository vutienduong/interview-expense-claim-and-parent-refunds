const fs = require("node:fs"),
  read = (p) => fs.readFileSync(p, "utf8");
const script = (s) => "<script>" + s + "</script>\n";
const html =
  read("shell.html").replace("/* EXTRA */", () => read("style.css")) +
  '<script type="application/octet-stream" id="runtime">' +
  read("vendor/ocr.b64").trim() +
  "</script>\n" +
  '<script type="text/javascript">' +
  read("vendor/tesseract.min.js") +
  "\n</script>\n" +
  ["engine.cjs", "lab.js", "ui.js"].map((f) => script(read(f))).join("") +
  "</body></html>";
fs.writeFileSync("ClaimDesk-MVP.html", html);
