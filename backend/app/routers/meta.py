from fastapi import APIRouter

from .. import clock, config
from ..stages import DEFAULT_PROBABILITY, OPEN_STAGES, STAGE_LABELS, STAGES

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/meta")
def get_meta() -> dict:
    return {
        "stages": [
            {
                "key": s,
                "label": STAGE_LABELS[s],
                "default_probability": DEFAULT_PROBABILITY[s],
                "open": s in OPEN_STAGES,
            }
            for s in STAGES
        ],
        "today": clock.today().isoformat(),
        "version": config.APP_VERSION,
    }
