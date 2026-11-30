import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
const submission = join(project, "submission");
const source = join(submission, "ScrapSaathi-demo.mp4");
const cues = JSON.parse(readFileSync(join(submission, "narration.json"), "utf8"));
const cache = join(project, ".work", "elevenlabs");
const voice = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
const key = process.env.ELEVENLABS_API_KEY;
const model = "eleven_multilingual_v2";
const duration = path => Number(execFileSync("ffprobe", [
  "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path,
], { encoding: "utf8" }).trim());
const ffmpeg = args => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });

async function getClip(text) {
  const payload = JSON.stringify({ text, model_id: model, language_code: "en" });
  const hash = createHash("sha256").update(voice + payload).digest("hex");
  const clip = join(cache, hash + ".mp3");
  if (existsSync(clip)) return clip;
  if (!key) throw new Error("Set ELEVENLABS_API_KEY in the local .env file. It needs Text to Speech access.");
  const url = "https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(voice) + "?output_format=mp3_44100_128";
  const response = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(60000),
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: payload,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const reason = String(result.detail?.code || result.detail?.status || "").replace(/[^a-z0-9_-]/gi, "");
    throw new Error("ElevenLabs returned HTTP " + response.status + " " + reason + ". Completed lines are cached for a retry.");
  }
  if (!response.headers.get("Content-Type")?.startsWith("audio/")) throw new Error("ElevenLabs returned an unexpected media type.");
  const temp = join(cache, randomUUID() + ".mp3");
  try {
    writeFileSync(temp, Buffer.from(await response.arrayBuffer()));
    if (!(duration(temp) > 0)) throw new Error("ElevenLabs returned an empty clip.");
    renameSync(temp, clip);
  } finally { rmSync(temp, { force: true }); }
  return clip;
}

async function main() {
  const length = duration(source);
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  for (const [i, cue] of cues.entries()) {
    if (!(cue.start >= (i ? cues[i-1].end : 0) && cue.end > cue.start && cue.end <= length && cue.text.trim()))
      throw new Error("Check the narration timing on line " + (i + 1));
  }
  mkdirSync(cache, { recursive: true });
  const inputs = ["-f", "lavfi", "-t", String(length), "-i", "anullsrc=r=48000:cl=mono"], filters = [];
  for (const [i, cue] of cues.entries()) {
    const clip = await getClip(cue.text);
    const tempo = Math.max(1, duration(clip) / (cue.end - cue.start - 0.08));
    inputs.push("-i", clip);
    filters.push(`[${i+1}:a]atempo=${tempo.toFixed(6)},aformat=sample_rates=48000:channel_layouts=mono,asetpts=N/SR/TB,adelay=${Math.round(cue.start*1000)}:all=1[a${i}]`);
  }
  filters.push("[0:a]" + cues.map((_, i) => "[a" + i + "]").join("") + `amix=inputs=${cues.length+1}:normalize=0:duration=first[n]`);
  const narration = join(submission, "ScrapSaathi-voiceover.mp3");
  const narrated = join(submission, "ScrapSaathi-narrated.mp4");
  const tempAudio = join(cache, randomUUID() + ".mp3"), tempVideo = join(cache, randomUUID() + ".mp4");
  try {
    ffmpeg([...inputs, "-filter_complex", filters.join(";"), "-map", "[n]", "-t", String(length), "-c:a", "libmp3lame", "-b:a", "160k", tempAudio]);
    if (Math.abs(duration(tempAudio) - length) > 0.15) throw new Error("The voiceover track has an unexpected duration.");
    ffmpeg(["-i", source, "-i", tempAudio, "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=0[a]",
      "-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", tempVideo]);
    if (Math.abs(duration(tempVideo) - length) > 0.15) throw new Error("The narrated export has an unexpected duration.");
    renameSync(tempAudio, narration);
    renameSync(tempVideo, narrated);
  } finally { for (const path of [tempAudio, tempVideo]) rmSync(path, { force: true }); }
  console.log("Created " + narration + "\nCreated " + narrated);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
