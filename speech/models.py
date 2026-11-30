"""Fetch versioned Apache-2.0 models at image build time. No runtime download."""
import hashlib
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

versions = {
    "en": ("vosk-model-small-en-us-0.15", "09ab50ccd62b674cbaa231b825f9c1cb"),
    "hi": ("vosk-model-small-hi-0.22", "80f1265262c9a8a515f2707498e1b485"),
}
for language, (name, checksum) in versions.items():
    archive = Path("/tmp") / (name + ".zip")
    with urlopen("https://alphacephei.com/vosk/models/" + archive.name, timeout=90) as response:
        archive.write_bytes(response.read())
    if hashlib.md5(archive.read_bytes()).hexdigest() != checksum:
        raise ValueError("Model download differs from Vosk's published catalog: " + name)
    with ZipFile(archive) as zipped:
        zipped.extractall("/speech/models")
    (Path("/speech/models") / name).rename(Path("/speech/models") / language)
    archive.unlink()
