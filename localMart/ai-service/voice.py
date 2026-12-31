"""LocalMart local speech recognition. Bind to loopback only."""
import os
from io import BytesIO
import asyncio
from fastapi import FastAPI, Request, HTTPException
from fastapi.concurrency import run_in_threadpool
from faster_whisper import WhisperModel
import uvicorn

app = FastAPI()
busy = asyncio.Lock()

def recognize(data):
    segments, _ = model.transcribe(BytesIO(data), beam_size=3,
        vad_filter=True, condition_on_previous_text=False)
    return " ".join(s.text.strip() for s in segments).strip()

@app.post("/transcribe")
async def transcribe(request: Request):
    if request.headers.get("x-localmart") != "voice" or "origin" in request.headers:
        raise HTTPException(403)
    if busy.locked():
        raise HTTPException(429)
    async with busy:
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > 2097152:
                raise HTTPException(413)
            data.extend(chunk)
        try:
            text = await run_in_threadpool(recognize, data)
        except Exception as exc:
            print("Transcription error", type(exc).__name__)
            raise HTTPException(400, "Could not decode recording") from None
        if not text:
            raise HTTPException(422, "No speech detected")
        return {"text": text}

if __name__ == "__main__":
    print("Loading multilingual Whisper base. First launch downloads the model.")
    model = WhisperModel(os.getenv("LOCALMART_WHISPER_MODEL", "base"),
                         device="cpu", compute_type="int8", cpu_threads=4)
    uvicorn.run(app, host="127.0.0.1", port=8002, access_log=False)
