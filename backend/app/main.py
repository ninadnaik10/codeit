import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.db import ensure_indexes, get_db
from app.routers import auth, execution, groups, problems, tests


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await ensure_indexes(get_db())
    except Exception:
        logging.getLogger(__name__).warning("Could not ensure MongoDB indexes", exc_info=True)
    yield
    judge0 = getattr(app.state, "judge0", None)
    if judge0 is not None:
        await judge0.aclose()


def create_app() -> FastAPI:
    app = FastAPI(title="CodeIt API", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    api = APIRouter(prefix="/api")

    @api.get("/health")
    async def health():
        return {"status": "ok"}

    for r in (auth, problems, groups, tests, execution):
        api.include_router(r.router)
    app.include_router(api)
    return app


app = create_app()
