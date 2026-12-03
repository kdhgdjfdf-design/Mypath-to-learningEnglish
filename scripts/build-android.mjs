import { readFile, writeFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const html = await readFile("index.html", "utf8");
const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];

if (matches.length !== 1) {
  throw new Error("Expected exactly one inline application script in index.html");
}

const originalApp = matches[0][1];
const bridgeLine = "const P=cap.Plugins&&cap.Plugins.SpeechRecognition;";
if (!originalApp.includes(bridgeLine)) {
  throw new Error("Speech recognition bridge marker was not found; refusing to create a partial Android build");
}

const app = [
  'import { SpeechRecognition } from "@capacitor-community/speech-recognition";',
  "window.__SpeechRecognitionPlugin = SpeechRecognition;",
  originalApp.replace(
    bridgeLine,
    "const P=window.__SpeechRecognitionPlugin||(cap.Plugins&&cap.Plugins.SpeechRecognition);"
  )
].join("\n");

await mkdir("www", { recursive: true });
await build({
  stdin: {
    contents: app,
    resolveDir: process.cwd(),
    sourcefile: "app.js",
    loader: "js"
  },
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["es2020"],
  outfile: "www/app.js"
});

const builtHtml = html.replace(matches[0][0], '<script src="./app.js"></script>');
await writeFile("www/index.html", builtHtml, "utf8");
console.log("Android web bundle created; Capacitor speech recognition is explicitly registered.");
