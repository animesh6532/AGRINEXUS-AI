"""
Farm AI Copilot API Endpoints (/api/v1/assistant)

Provides production-quality endpoints for global AI Copilot interaction:
- POST /api/v1/assistant/chat: Standard JSON chat completion.
- POST /api/v1/assistant/chat/stream: SSE real-time streaming endpoint.
- POST /api/v1/assistant/analyze-image: Leaf/pest image inspection integration.
- GET  /api/v1/assistant/conversations: Conversation history list.
- GET  /api/v1/assistant/conversations/{id}: Single conversation messages.
- DELETE /api/v1/assistant/conversations/{id}: Delete conversation session.
- POST /api/v1/assistant/conversations/{id}/title: Update conversation title.
"""

import json
import uuid
from typing import Any, Dict, List, Optional, Literal
from starlette.concurrency import run_in_threadpool
from app.core.config import settings
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.core.dependencies import get_db
from app.database.models import Conversation, Message, FarmActivityEvent
from app.services.assistant_orchestrator import AssistantOrchestrator
from app.services.model_registry import ModelRegistry


from .auth import get_current_user_id

router = APIRouter(prefix="/assistant", tags=["assistant"])



class PageContextPayload(BaseModel):
    route: Optional[str] = None
    page_name: Optional[str] = None
    field_id: Optional[int] = None
    crop_id: Optional[int] = None
    crop_name: Optional[str] = None
    location_name: Optional[str] = None


class CopilotChatRequest(BaseModel):
    conversation_id: Optional[str] = Field(None, description="Existing conversation session ID")
    message: str = Field(..., min_length=1, description="Farmer query message")
    page_context: Optional[PageContextPayload] = None
    field_id: Optional[int] = None
    crop_id: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class TitleUpdatePayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)


@router.post(
    "/chat",
    status_code=status.HTTP_200_OK,
    summary="Chat with Farm AI Copilot (JSON)",
)
def chat_with_copilot(
    payload: CopilotChatRequest,
    user_id: str = Depends(get_current_user_id),
) -> Dict[str, Any]:
    """Execute copilot reasoning and return structured JSON response."""
    try:
        p_ctx = payload.page_context.model_dump() if payload.page_context else None
        res = AssistantOrchestrator.process_chat(
            user_id=user_id,
            message=payload.message,
            conversation_id=payload.conversation_id,
            page_context=p_ctx,
            field_id=payload.field_id,
            crop_id=payload.crop_id,
            lat=payload.latitude,
            lon=payload.longitude,
        )
        return res
    except Exception as exc:
        logger.error("Copilot chat error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process assistant request.",
        )


@router.post(
    "/chat/stream",
    summary="Chat with Farm AI Copilot (SSE Streaming)",
)
def stream_copilot_chat(
    payload: CopilotChatRequest,
    user_id: str = Depends(get_current_user_id),
):
    """Stream SSE events for copilot interaction."""
    p_ctx = payload.page_context.model_dump() if payload.page_context else None
    return StreamingResponse(
        AssistantOrchestrator.process_chat_stream(
            user_id=user_id,
            message=payload.message,
            conversation_id=payload.conversation_id,
            page_context=p_ctx,
            field_id=payload.field_id,
            crop_id=payload.crop_id,
            lat=payload.latitude,
            lon=payload.longitude,
        ),
        media_type="text/event-stream",
    )


@router.post(
    "/analyze-image",
    status_code=status.HTTP_200_OK,
    summary="Analyze leaf or pest image via Copilot",
)
async def analyze_image_with_copilot(
    file: UploadFile = File(...),
    conversation_id: Optional[str] = Form(None),
    analysis_type: Literal["disease", "pest"] = Form("disease"),
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    if file.content_type not in settings.ALLOWED_IMAGE_TYPES:
        raise HTTPException(415, "Please upload a supported image.")
    limit = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    contents = await file.read(limit + 1)
    if not contents or len(contents) > limit:
        raise HTTPException(413 if contents else 400, "Invalid image size.")
    if conversation_id and not db.query(Conversation).filter_by(id=conversation_id, user_id=user_id).first():
        raise HTTPException(404, "Conversation not found.")
    registry = ModelRegistry()
    pest = analysis_type == "pest"
    try:
        result = await run_in_threadpool(registry.predict_pest_visual if pest else registry.predict_disease, contents)
    except RuntimeError as exc:
        raise HTTPException(503, "Image analysis is unavailable.") from exc
    except (ValueError, OSError) as exc:
        raise HTTPException(400, "Cannot read this image.") from exc

    label = result["predicted_pest" if pest else "predicted_disease"]
    title = "Pest identification" if pest else "Plant health"
    summary = f"{title}: {label} ({result['confidence']:.1%} model confidence)."
    if pest and label == "Inconclusive":
        summary = f"Pest identification inconclusive. Highest candidate score was {result['confidence']:.1%}."
    conversation = AssistantOrchestrator.get_or_create_conversation(user_id, conversation_id, db=db)
    if not conversation_id:
        conversation.title = title
    db.add(Message(id=str(uuid.uuid4()), conversation_id=conversation.id, role="user",
                   content=f"Uploaded image for {analysis_type} analysis"))
    reply = Message(id=str(uuid.uuid4()), conversation_id=conversation.id, role="assistant",
                    content=summary, metadata_json=json.dumps({"analysis_type": analysis_type,
                                                               "label": label, "confidence": result["confidence"]}))
    db.add(reply)
    db.add(FarmActivityEvent(user_id=user_id, event_type="ANALYSIS", title=title, description=summary))
    db.commit()
    return reply.to_dict()


@router.get(
    "/conversations",
    summary="List user's persistent conversations",
)
async def list_conversations(
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Fetch history list of conversations for current authenticated user."""
    convs = (
        db.query(Conversation)
        .filter(Conversation.user_id == user_id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return [c.to_dict() for c in convs]


@router.get(
    "/conversations/{conversation_id}",
    summary="Get conversation details and messages",
)
async def get_conversation(
    conversation_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Fetch messages in a specific conversation session."""
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    msgs = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )

    data = conv.to_dict()
    data["messages"] = [m.to_dict() for m in msgs]
    return data


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete conversation session",
)
async def delete_conversation(
    conversation_id: str,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Delete a conversation session owned by user."""
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    db.delete(conv)
    db.commit()
    return {"status": "success", "message": f"Conversation {conversation_id} deleted."}


@router.post(
    "/conversations/{conversation_id}/title",
    status_code=status.HTTP_200_OK,
    summary="Update conversation title",
)
async def update_conversation_title(
    conversation_id: str,
    payload: TitleUpdatePayload,
    user_id: str = Depends(get_current_user_id),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Update title of a conversation session."""
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    conv.title = payload.title.strip()
    db.commit()
    return {"status": "success", "title": conv.title}
