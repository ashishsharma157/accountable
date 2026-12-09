"""Only mounted when ACCOUNTABLE_TEST_MODE is set (the end-to-end suite)."""

from fastapi import APIRouter, HTTPException

from .. import config, seed

router = APIRouter(prefix="/api/_test", tags=["testing"])


@router.post("/reset")
def reset() -> dict:
    if config.is_real_db(config.db_path()):
        raise HTTPException(403, "Refusing to reset the real database.")
    seed.seed()
    return {"ok": True}
