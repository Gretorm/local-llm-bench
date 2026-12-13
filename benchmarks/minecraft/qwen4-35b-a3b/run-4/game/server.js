/* server.js — tiny zero-dependency static file server for WebCraft.
 * Usage: node server.js   (then open http://localhost:8080/)
 * Optional: set PORT env var to use a different port. */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch (e) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("400 Bad Request");
    return;
  }
  if (urlPath === "/" || urlPath === "") urlPath = "/index.html";

  const filePath = path.normalize(path.join(ROOT, urlPath));
  // path-traversal guard: must stay inside ROOT
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("403 Forbidden");
    return;
  }

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store", // always serve fresh files while developing
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.on("error", (e) => {
  if (e && e.code === "EADDRINUSE") {
    console.log(`Port ${PORT} is already in use.`);
    console.log("The game may already be running — open http://localhost:" + PORT + "/ in your browser.");
    process.exit(0);
  }
  console.error("Server error:", e);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log("WebCraft is being served at http://localhost:" + PORT + "/");
  console.log("Open that address in your browser. Press Ctrl+C to stop.");
});
