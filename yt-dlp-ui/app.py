"""Local Web UI backend for yt-dlp (pure Python stdlib, zero extra dependencies)."""
import json
import os
import re
import subprocess
import threading
import time
import urllib.parse
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(HERE)
DOWNLOAD_DIR = os.path.join(PROJECT_ROOT, "downloads")
os.makedirs(DOWNLOAD_DIR, exist_ok=True)

HOST = "127.0.0.1"
PORT = 8765

AUDIO_FORMATS = {"mp3", "wav", "m4a"}
VIDEO_FORMATS = {"mp4", "webm", "mkv"}

JOBS = {}
JOBS_LOCK = threading.Lock()


def clean_url(url: str) -> str:
    url = (url or "").strip()
    # Fix accidentally shell-escaped query characters like \? \= \&
    url = re.sub(r"\\([?&=])", r"\1", url)
    return url


def normalize_time(val: str) -> str:
    val = (val or "").strip()
    if not val:
        return ""
    if not re.match(r"^\d+(:\d{1,2}){0,2}(\.\d+)?$", val):
        raise ValueError(f"時間格式錯誤：{val}（請用 HH:MM:SS、MM:SS 或秒數）")
    return val


def build_ytdlp_cmd(url: str, fmt: str, quality: str, start: str, end: str) -> list:
    cmd = ["yt-dlp", "--no-playlist", "--newline", "-P", DOWNLOAD_DIR]

    if fmt in AUDIO_FORMATS:
        cmd += ["-x", "--audio-format", fmt]
        if fmt != "wav":
            q = (quality or "0").strip()
            cmd += ["--audio-quality", q]
    elif fmt in VIDEO_FORMATS:
        if quality and quality != "best":
            h = int(quality)
            if fmt == "mp4":
                f_sel = f"bestvideo[height<={h}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<={h}]+bestaudio/best[height<={h}]/best"
            else:
                f_sel = f"bestvideo[height<={h}]+bestaudio/best[height<={h}]/best"
        else:
            if fmt == "mp4":
                f_sel = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
            else:
                f_sel = "bestvideo+bestaudio/best"
        cmd += ["-f", f_sel, "--merge-output-format", fmt]
    else:
        raise ValueError(f"不支援的格式：{fmt}")

    # Time range (optional; default is full video)
    if start or end:
        s = start or "0"
        e = end or "inf"
        cmd += ["--download-sections", f"*{s}-{e}"]
        if fmt in VIDEO_FORMATS:
            cmd += ["--force-keyframes-at-cuts"]

    cmd += [url]
    return cmd


def run_download_job(job_id: str, cmd: list):
    with JOBS_LOCK:
        JOBS[job_id]["status"] = "running"
        JOBS[job_id]["cmd"] = " ".join(cmd)

    try:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        for line in proc.stdout:
            line = line.rstrip()
            if not line:
                continue
            with JOBS_LOCK:
                job = JOBS[job_id]
                job["logs"].append(line)
                if len(job["logs"]) > 200:
                    job["logs"] = job["logs"][-200:]
                m = re.search(r"(\d+(?:\.\d+)?)%", line)
                if m:
                    job["progress"] = float(m.group(1))
        rc = proc.wait()
        with JOBS_LOCK:
            JOBS[job_id]["status"] = "done" if rc == 0 else "error"
            JOBS[job_id]["returncode"] = rc
            if rc == 0:
                JOBS[job_id]["progress"] = 100.0
    except Exception as exc:
        with JOBS_LOCK:
            JOBS[job_id]["status"] = "error"
            JOBS[job_id]["logs"].append(f"ERROR: {exc}")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return  # Keep terminal clean

    def send_json(self, code: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/" or path == "/index.html":
            with open(os.path.join(HERE, "index.html"), "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/jobs":
            with JOBS_LOCK:
                jobs_list = sorted(JOBS.values(), key=lambda x: -x["created_at"])
            self.send_json(200, {"jobs": jobs_list})
            return

        if path == "/api/files":
            files = []
            for name in os.listdir(DOWNLOAD_DIR):
                full = os.path.join(DOWNLOAD_DIR, name)
                if os.path.isfile(full) and not name.startswith("."):
                    st = os.stat(full)
                    files.append({
                        "name": name,
                        "size": st.st_size,
                        "mtime": st.st_mtime,
                        "url": "/downloads/" + urllib.parse.quote(name),
                    })
            files.sort(key=lambda x: -x["mtime"])
            self.send_json(200, {"dir": DOWNLOAD_DIR, "files": files})
            return

        if path.startswith("/downloads/"):
            fname = urllib.parse.unquote(path[len("/downloads/"):])
            fname = os.path.basename(fname)
            full = os.path.join(DOWNLOAD_DIR, fname)
            if not os.path.isfile(full):
                self.send_json(404, {"error": "檔案不存在"})
                return
            ext = os.path.splitext(fname)[1].lower()
            ctype = {
                ".mp3": "audio/mpeg",
                ".wav": "audio/wav",
                ".m4a": "audio/mp4",
                ".mp4": "video/mp4",
                ".webm": "video/webm",
                ".mkv": "video/x-matroska",
            }.get(ext, "application/octet-stream")
            st = os.stat(full)
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(st.st_size))
            self.send_header("Accept-Ranges", "bytes")
            self.end_headers()
            with open(full, "rb") as f:
                while chunk := f.read(65536):
                    self.wfile.write(chunk)
            return

        self.send_json(404, {"error": "Not found"})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_json(400, {"error": "無效的 JSON"})
            return

        if parsed.path == "/api/info":
            url = clean_url(body.get("url", ""))
            if not url:
                self.send_json(400, {"error": "請輸入影片網址"})
                return
            try:
                out = subprocess.check_output(
                    ["yt-dlp", "--dump-single-json", "--no-playlist", "--no-warnings", url],
                    stderr=subprocess.STDOUT,
                    text=True,
                    timeout=30,
                )
                info = json.loads(out)
                heights = sorted(
                    {f.get("height") for f in info.get("formats", []) if isinstance(f.get("height"), int)},
                    reverse=True,
                )
                self.send_json(200, {
                    "title": info.get("title"),
                    "duration": info.get("duration"),
                    "duration_string": info.get("duration_string"),
                    "uploader": info.get("uploader"),
                    "thumbnail": info.get("thumbnail"),
                    "heights": heights,
                })
            except subprocess.CalledProcessError as e:
                self.send_json(500, {"error": e.output.strip()[-500:]})
            except Exception as e:
                self.send_json(500, {"error": str(e)})
            return

        if parsed.path == "/api/download":
            try:
                url = clean_url(body.get("url", ""))
                if not url:
                    raise ValueError("請輸入影片網址")
                fmt = (body.get("format") or "mp3").lower().strip()
                quality = str(body.get("quality") or "").strip()
                start = normalize_time(body.get("start", ""))
                end = normalize_time(body.get("end", ""))
                cmd = build_ytdlp_cmd(url, fmt, quality, start, end)
            except Exception as e:
                self.send_json(400, {"error": str(e)})
                return

            job_id = str(uuid.uuid4())[:8]
            with JOBS_LOCK:
                JOBS[job_id] = {
                    "id": job_id,
                    "url": url,
                    "format": fmt,
                    "quality": quality or "best",
                    "range": f"{start or '0'} - {end or '全片'}" if (start or end) else "全片",
                    "status": "queued",
                    "progress": 0.0,
                    "logs": [],
                    "created_at": time.time(),
                }
            t = threading.Thread(target=run_download_job, args=(job_id, cmd), daemon=True)
            t.start()
            self.send_json(200, {"job_id": job_id})
            return

        self.send_json(404, {"error": "Not found"})


def main():
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"yt-dlp UI running at http://{HOST}:{PORT}")
    print(f"Download directory: {DOWNLOAD_DIR}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
