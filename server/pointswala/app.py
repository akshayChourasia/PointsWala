from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from . import counter, customer, login, settings
from .db import make_pool
from .web import Db


def create_app(config: settings.Settings | None = None) -> FastAPI:
    config = config or settings.read()
    pool = make_pool(config.database_url)

    @asynccontextmanager
    async def life(_: FastAPI) -> AsyncIterator[None]:
        pool.open()
        yield
        pool.close()

    app = FastAPI(
        title="PointsWala",
        lifespan=life,
        docs_url="/docs" if config.dev else None,
        redoc_url=None,
        openapi_url="/openapi.json" if config.dev else None,
    )
    app.state.settings, app.state.pool = config, pool
    app.add_middleware(GZipMiddleware)
    app.add_middleware(
        CORSMiddleware, allow_origins=config.origins, allow_methods=["*"], allow_headers=["*"], max_age=600
    )

    @app.exception_handler(HTTPException)
    async def problem(_: Request, e: HTTPException) -> JSONResponse:
        return JSONResponse(e.detail if isinstance(e.detail, dict) else {"problem": "failed"}, e.status_code)

    @app.get("/health")
    def health(db: Db) -> dict[str, bool]:
        db.execute("select 1")
        return {"ok": True}

    for part in (login, customer, counter):
        app.include_router(part.router)
    return app
