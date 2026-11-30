FROM python:3.11-slim-bookworm
WORKDIR /speech
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libgomp1 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir vosk==0.3.45
COPY models.py ./
RUN python models.py
COPY service.py ./
USER 65534:65534
CMD ["python", "-u", "service.py"]
