"""Windows / Linux start script. Creates an isolated CPU environment."""

import hashlib
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import venv
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENV = ROOT / ".venv"
PYTHON = ENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def setup():
    if sys.version_info[:2] not in ((3, 11), (3, 12), (3, 13)) or sys.maxsize < 2**32:
        raise SystemExit(
            "Please install Python 3.12 (64-bit) from python.org and run again."
        )
    if not PYTHON.is_file():
        print("Creating the local Python environment...", flush=True)
        venv.create(ENV, with_pip=True)
    marker = ENV / ".lungxai-installed"
    requirements = ROOT / "requirements.txt"
    fingerprint = hashlib.sha256(
        requirements.read_bytes() + Path(__file__).read_bytes()
    ).hexdigest()
    if not marker.exists() or marker.read_text().strip() != fingerprint:
        print(
            "First start requires internet. Installing PyTorch and the app. Keep this window open.",
            flush=True,
        )

        def install(*args):
            subprocess.run(
                [
                    str(PYTHON),
                    "-m",
                    "pip",
                    "install",
                    "--disable-pip-version-check",
                    "--timeout",
                    "100",
                    "--retries",
                    "3",
                    *args,
                ],
                check=True,
            )

        if sys.platform == "darwin":
            install("torch==2.11.0", "torchvision==0.26.0")
        else:
            install(
                "torch==2.11.0",
                "torchvision==0.26.0",
                "--index-url",
                "https://download.pytorch.org/whl/cpu",
            )
        install("-r", str(requirements))
        subprocess.run(
            [
                str(PYTHON),
                "-c",
                "import torch, torchvision, torchxrayvision, fastapi, reportlab, uvicorn",
            ],
            check=True,
        )
        marker.write_text(fingerprint)
    return subprocess.call(
        [str(PYTHON), str(Path(__file__).resolve()), "--serve"], cwd=ROOT
    )


def serve():
    import uvicorn

    from backend.app import app

    sock = socket.socket()
    try:
        sock.bind(("127.0.0.1", 8000))
    except OSError:
        sock.bind(("127.0.0.1", 0))
    url = "http://127.0.0.1:" + str(sock.getsockname()[1])
    print(
        "\nLungXAI is starting at "
        + url
        + "\nKeep this terminal open. Press Ctrl+C to stop.\n",
        flush=True,
    )

    def open_when_ready():
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        for _ in range(180):
            try:
                with opener.open(url + "/api/status", timeout=1) as res:
                    if res.status == 200:
                        webbrowser.open(url)
                        return
            except OSError:
                time.sleep(0.5)

    if not os.getenv("LUNGXAI_NO_BROWSER"):
        threading.Thread(target=open_when_ready, daemon=True).start()
    uvicorn.Server(uvicorn.Config(app, access_log=False)).run(sockets=[sock])


if __name__ == "__main__":
    os.chdir(ROOT)
    try:
        if "--serve" in sys.argv:
            serve()
        else:
            sys.exit(setup())
    except KeyboardInterrupt:
        pass
    except subprocess.CalledProcessError:
        sys.exit(
            "Installation stopped. Check the pip message above, then restart the launcher to retry."
        )
