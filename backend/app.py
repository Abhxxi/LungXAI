"""Loopback-only UI and stateless API."""

import asyncio
import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .model import CLASSES, LIMIT, ROOT, Engine, PackageError, ScanError, decode
from .report import make_report


def create_app(factory=Engine):
    @asynccontextmanager
    async def lifespan(app):
        app.state.engine = None
        app.state.problem = ""
        app.state.gate = asyncio.Lock()
        try:
            app.state.engine = await run_in_threadpool(factory)
            print(
                "Verified model ready on", app.state.engine.device.upper(), flush=True
            )
        except PackageError as err:
            app.state.problem = str(err)
            print(err, flush=True)
        except Exception:
            logging.exception("Model initialization failed")
            app.state.problem = "The model could not be loaded. Check the terminal for details and restart."
        yield
        app.state.engine = None

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "[::1]"]
    )

    @app.middleware("http")
    async def private(request: Request, call_next):
        if request.method == "POST" and request.headers.get("x-lungxai") != "local":
            return Response(status_code=403)
        result = await call_next(request)
        result.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
                "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; "
                "style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
            }
        )
        return result

    @app.get("/api/status")
    async def status():
        e = app.state.engine
        return {
            "ready": e is not None,
            "device": e.device if e else None,
            "problem": app.state.problem,
            "hasExampleMap": bool(e and e.example),
        }

    @app.get("/api/example.png")
    async def example():
        e = app.state.engine
        if e is None or not e.example:
            raise HTTPException(404)
        return Response(e.example, media_type="image/png")

    async def read_image(request):
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > LIMIT:
                raise HTTPException(413, "The maximum file size is 10 MB.")
            data.extend(chunk)
        try:
            return await run_in_threadpool(decode, data)
        except ScanError as exc:
            raise HTTPException(422, str(exc)) from exc

    async def analyze(request):
        engine = app.state.engine
        if engine is None:
            raise HTTPException(503, app.state.problem)
        if app.state.gate.locked():
            raise HTTPException(429, "One scan is already running. Try again shortly.")
        async with app.state.gate:
            gray = await read_image(request)
            try:
                return await run_in_threadpool(engine.analyze, gray)
            except Exception as exc:
                logging.exception("Inference failed")
                raise HTTPException(
                    500, "Analysis failed. Check the local terminal."
                ) from exc

    @app.post("/api/analyze")
    async def run(request: Request):
        if request.headers.get("accept") != "application/x-ndjson":
            return await analyze(request)
        # Read the body before switching to streaming, so the disconnect monitor
        # never competes with request.stream(). Keep progress tied to model work.
        if app.state.engine is None:
            raise HTTPException(503, app.state.problem)
        if app.state.gate.locked():
            raise HTTPException(429, "One scan is already running. Try again shortly.")
        async with app.state.gate:
            gray = await read_image(request)
        loop = asyncio.get_running_loop()
        events = asyncio.Queue()

        def progress(count):
            loop.call_soon_threadsafe(events.put_nowait, {"completed": count})

        async def produce():
            try:
                async with app.state.gate:
                    result = await run_in_threadpool(
                        app.state.engine.analyze, gray, progress
                    )
                await events.put({"result": result})
            except Exception:
                logging.exception("Inference failed")
                await events.put({"error": "Analysis failed. See the local terminal."})

        async def stream():
            task = asyncio.create_task(produce())
            try:
                while True:
                    event = await events.get()
                    yield (
                        json.dumps(event, separators=(",", ":"), allow_nan=False) + "\n"
                    )
                    if "completed" not in event:
                        break
            finally:
                await task

        return StreamingResponse(stream(), media_type="application/x-ndjson")

    @app.post("/api/report")
    async def report(request: Request, finding: str):
        if finding not in CLASSES:
            raise HTTPException(422, "Unknown finding.")
        # Recompute on demand from the same File object. No server-side study cache.
        result = await analyze(request)
        blob = await run_in_threadpool(make_report, result, finding)
        return Response(
            blob,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="LungXAI-report.pdf"'
            },
        )

    app.mount(
        "/",
        StaticFiles(directory=ROOT / "frontend" / "public", html=True),
        name="studio",
    )
    return app


app = create_app()
