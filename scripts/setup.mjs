import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, renameSync } from "node:fs";

const FILE = "models/ggml-large-v3-turbo.bin";
const SHA = "1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69";
if (existsSync(FILE)) {
  console.log("Speech model is already here.");
} else {
  mkdirSync("models", { recursive: true });
  console.log("Downloading the speech model (1.6 GB)…");
  execSync(`curl -fL --retry 3 -o ${FILE}.part https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin`, { stdio: "inherit" });
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(`${FILE}.part`)) hash.update(chunk);
  if (hash.digest("hex") !== SHA) throw new Error("The download doesn't match its checksum. Delete models/ and try again.");
  renameSync(`${FILE}.part`, FILE);
}
for (const cmd of ["whisper-server", "ffmpeg"]) {
  try {
    execSync(`command -v ${cmd}`, { stdio: "ignore" });
  } catch {
    console.log(`Missing ${cmd}. Run: brew install ${cmd === "ffmpeg" ? "ffmpeg" : "whisper-cpp"}`);
  }
}
