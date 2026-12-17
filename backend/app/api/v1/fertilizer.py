"""
Fertilizer Recommendation API Router.
"""

from fastapi import APIRouter, HTTPException, status, UploadFile, File
from ...schemas.fertilizer import (
    FertilizerRecommendRequest,
    FertilizerRecommendResponse,
    FertilizerImageRequest,
    FertilizerImageResponse,
    NearbyShopsRequest,
    NearbyShopsResponse,
    SupplierResponse,
    SoilContextRequest,
    SoilContextResponse,
    OCRSoilReportResponse,
    SoilVisualScanResponse,
)
from ...services.model_registry import ModelRegistry
from ...services.fertilizer_image_resolver import FertilizerImageResolver
from ...services.supplier_provider_factory import SupplierProviderFactory
from ...services.ocr_service import OCRSoilTestService
from ...services.cv_service import CVService
from ...services.agriculture.soil_context import SoilContextService

from .activity import AnalysisRoute

router = APIRouter(route_class=AnalysisRoute, prefix="/fertilizer", tags=["fertilizer"])


@router.post(
    "/recommend",
    response_model=FertilizerRecommendResponse,
    summary="Recommend fertilizer formulation",
    description="Uses LightGBM model trained on Western Maharashtra soil/crop data to recommend a fertilizer formulation."
)
async def recommend_fertilizer(payload: FertilizerRecommendRequest):
    """Predict fertilizer formulation recommendation."""
    registry = ModelRegistry()
    try:
        res = registry.predict_fertilizer(payload.model_dump(by_alias=True))
        return FertilizerRecommendResponse(**res)
    except RuntimeError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Inference error: {str(e)}")


@router.post(
    "/resolve-image",
    response_model=FertilizerImageResponse,
    summary="Resolve fertilizer product image",
    description="Resolves verified product images using catalogue, Pexels API, or clean fallback placeholders."
)
async def resolve_fertilizer_image(payload: FertilizerImageRequest):
    """Resolve product image for predicted fertilizer formulation."""
    try:
        res = FertilizerImageResolver.resolve_fertilizer_image(payload.fertilizer_name)
        return FertilizerImageResponse(**res)
    except Exception as e:
        return FertilizerImageResponse(attribution=f"Product image unavailable ({str(e)})")


@router.post(
    "/soil-context",
    response_model=SoilContextResponse,
    summary="Get location-based geospatial soil context",
    description="Queries SoilGrids ISRIC REST API v2.0 for location soil properties. Returns status='unavailable' if offline (never fabricates values)."
)
async def get_soil_context(payload: SoilContextRequest):
    """Fetch geospatial soil context for coordinates."""
    try:
        return SoilContextService.fetch_isric_soilgrids_data(payload.latitude, payload.longitude)
    except Exception as e:
        return SoilContextResponse(
            success=True,
            status="unavailable",
            source="SoilGrids",
            data=None,
            error_message=str(e)
        )


@router.get(
    "/suppliers",
    response_model=SupplierResponse,
    summary="Search nearby fertilizer & agro-input suppliers",
    description="Locates nearby fertilizer and agricultural suppliers around user GPS coordinates using OpenStreetMap (OSM) or configured provider."
)
def get_suppliers(
    latitude: float,
    longitude: float,
    radius_km: float = 5.0,
    sort_by: str = "nearest"
):
    """GET endpoint to search nearby suppliers."""
    try:
        provider = SupplierProviderFactory.get_provider()
        res = provider.find_suppliers(
            latitude=latitude,
            longitude=longitude,
            radius_km=radius_km,
            sort_by=sort_by
        )
        return SupplierResponse(**res)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Supplier search error: {str(e)}")


@router.post(
    "/nearby-shops",
    response_model=NearbyShopsResponse,
    summary="Search nearby fertilizer & agro-input shops (POST)",
    description="POST endpoint for finding nearby fertilizer suppliers around GPS location."
)
def find_nearby_shops(payload: NearbyShopsRequest):
    """POST endpoint to search nearby suppliers."""
    try:
        provider = SupplierProviderFactory.get_provider()
        res = provider.find_suppliers(
            latitude=payload.latitude,
            longitude=payload.longitude,
            radius_km=payload.radius_km or 5.0,
            sort_by=payload.sort_by or "nearest"
        )
        return NearbyShopsResponse(**res)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Nearby shops search error: {str(e)}")


@router.post(
    "/ocr-soil-report",
    response_model=OCRSoilReportResponse,
    summary="Scan and extract soil test report",
    description="Uses document OCR and OpenCV quality inspection to extract N, P, K, pH from Soil Health Cards for user verification."
)
async def ocr_soil_report(file: UploadFile = File(...)):
    """Extract soil test parameters from uploaded report image."""
    try:
        image_bytes = await file.read()
        res = OCRSoilTestService.extract_soil_report(image_bytes)
        return OCRSoilReportResponse(**res)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"OCR extraction failed: {str(e)}")


@router.post(
    "/soil-visual-scan",
    response_model=SoilVisualScanResponse,
    summary="Visual observation analysis of soil photo",
    description="Analyzes visual surface characteristics (color tone, texture appearance). Explicitly labeled as visual observation, not laboratory result."
)
async def soil_visual_scan(file: UploadFile = File(...)):
    """Analyze visual soil characteristics from uploaded image."""
    try:
        image_bytes = await file.read()
        res = CVService.inspect_soil_visual(image_bytes)
        return SoilVisualScanResponse(**res)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Soil visual scan failed: {str(e)}")


