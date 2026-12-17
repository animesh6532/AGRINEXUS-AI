"""Record successful signed-in analyses without saving uploaded images or raw inputs."""
import json

from fastapi import HTTPException, Request
from fastapi.routing import APIRoute
from starlette.concurrency import run_in_threadpool

from ...database import connection
from ...database.models import FarmActivityEvent
from .auth import resolve_user

ANALYSES = {
    "crop/recommend": ("Crop recommendation", "prediction"),
    "crop/recommend-smart": ("Crop selection", "recommendations"),
    "disease/predict": ("Plant health", "predicted_disease"),
    "fertilizer/recommend": ("Fertilizer recommendation", "predicted_formulation"),
    "irrigation/predict": ("Soil moisture in three hours", "ml_predicted_swc_3h"),
    "pest/predict": ("Pest identification", "predicted_pest"),
    "pest/risk": ("Pest risk", "risk_level"),
    "soil/analyze": ("Soil organic carbon", "predicted_soc"),
    "yield/predict": ("Yield forecast", "predicted_yield"),
}


def record_analysis(token, key, data):
    with connection.SessionLocal() as db:
        user = resolve_user(token, db)
        if not user:
            raise HTTPException(401, "Please sign in again.")
        title, field = ANALYSES[key]
        value = data.get(field)
        if field == "recommendations":
            value = ", ".join(item["display_name"] for item in (value or [])[:3])
        unit = data.get("unit") or data.get("target_unit") or ""
        db.add(FarmActivityEvent(
            user_id=user.id, event_type="ANALYSIS", title=title,
            description=f"{value} {unit}".strip() if value is not None and value != "" else "No recommendation",
        ))
        db.commit()


class AnalysisRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()
        key = "/".join(self.path.strip("/").split("/")[-2:])
        if key not in ANALYSES:
            return handler

        async def handle(request: Request):
            response = await handler(request)
            auth = request.headers.get("authorization", "")
            if auth.lower().startswith("bearer ") and response.status_code == 200:
                data = json.loads(response.body)
                if data.get("success", True):
                    await run_in_threadpool(record_analysis, auth[7:], key, data)
            return response

        return handle
