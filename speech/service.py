"""Private Compose service. Audio stays in memory and transcripts are never logged."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import subprocess
from threading import BoundedSemaphore
from vosk import KaldiRecognizer, Model, SetLogLevel

SetLogLevel(-1)
models = {lang: Model("/speech/models/" + lang) for lang in ("en", "hi")}
capacity = BoundedSemaphore(2)


class SpeechHandler(BaseHTTPRequestHandler):
    timeout = 12

    def log_message(self, *_):
        pass

    def reply(self, status, data):
        payload = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.reply(200 if self.path == "/healthz" else 404, {})

    def do_POST(self):
        language = self.path.strip("/")
        if language not in models:
            return self.reply(400, {"error": "Choose English or Hindi for local speech."})
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or not 0 < int(length) <= 8 * 1024 * 1024:
            return self.reply(413, {"error": "Record a short update and try again."})
        if not capacity.acquire(blocking=False):
            return self.reply(429, {"error": "The microphone service is busy. Try again."})
        try:
            decoded = subprocess.run(
                ["ffmpeg", "-v", "error", "-protocol_whitelist", "pipe",
                 "-format_whitelist", "matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,ogg,wav",
                 "-i", "pipe:0", "-t", "30", "-vn", "-ac", "1", "-ar", "16000",
                 "-f", "s16le", "pipe:1"],
                input=self.rfile.read(int(length)), capture_output=True, timeout=10,
            )
            if decoded.returncode or not decoded.stdout:
                return self.reply(422, {"error": "Could not read this recording. Try again or dictate into the update field."})
            recognizer = KaldiRecognizer(models[language], 16000)
            words = []
            for start in range(0, len(decoded.stdout), 8000):
                if recognizer.AcceptWaveform(decoded.stdout[start:start + 8000]):
                    words.append(json.loads(recognizer.Result())["text"])
            words.append(json.loads(recognizer.FinalResult())["text"])
            text = " ".join(filter(None, words)).strip()
            self.reply(200, {"transcript": text}) if text else self.reply(422, {"error": "No words heard. Move closer or type your update."})
        except (OSError, subprocess.TimeoutExpired):
            self.reply(503, {"error": "Speech is temporarily unavailable. Try again or type the update."})
        finally:
            capacity.release()


ThreadingHTTPServer(("0.0.0.0", 8080), SpeechHandler).serve_forever()
