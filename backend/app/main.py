import os
from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import config, migrate, seed
from .routers import meta, records, views


def prepare_database() -> None:
    """Create data/, run migrations, and load the sample data into a new database."""
    path = config.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    is_new = not path.exists() or migrate.current_revision(path) is None
    migrate.upgrade(path)
    if is_new and not seed.has_data(path):
        seed.seed(path)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", version=config.APP_VERSION, lifespan=lifespan)
    app.include_router(meta.router)
    app.include_router(records.router)
    app.include_router(views.router)
    if os.environ.get("ACCOUNTABLE_TEST_MODE"):
        from .routers import testing

        app.include_router(testing.router)
    return app


app = create_app()
