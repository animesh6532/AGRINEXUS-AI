"""
Integration tests for API v1 REST endpoints and image processing.
"""

import io
import pytest
from PIL import Image
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c



def test_health_endpoints(client):
    """Test GET /health and GET /api/v1/models/health."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert "models" in data

    models_response = client.get("/api/v1/models/health")
    assert models_response.status_code == 200
    m_data = models_response.json()
    assert m_data["status"] in ["healthy", "degraded"]


def test_crop_recommendation_endpoint(client):
    """Test POST /api/v1/crop/recommend."""
    payload = {
        "N": 90.0, "P": 42.0, "K": 43.0,
        "temperature": 20.87, "humidity": 82.0,
        "ph": 6.5, "rainfall": 202.9
    }
    response = client.post("/api/v1/crop/recommend", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "prediction" in data
    assert "top_k_predictions" in data


def test_crop_invalid_input_range(client):
    """Test validation failure for out-of-range pH."""
    payload = {
        "N": 90.0, "P": 42.0, "K": 43.0,
        "temperature": 20.87, "humidity": 82.0,
        "ph": 99.0,  # Invalid pH > 14
        "rainfall": 202.9
    }
    response = client.post("/api/v1/crop/recommend", json=payload)
    assert response.status_code == 422


def test_fertilizer_recommendation_endpoint(client):
    """Test POST /api/v1/fertilizer/recommend."""
    payload = {
        "Nitrogen": 20.0, "Phosphorus": 20.0, "Potassium": 20.0,
        "pH": 6.5, "Rainfall": 800.0, "Temperature": 26.0,
        "District_Name": "Pune", "Soil_color": "Black", "Crop": "Sugarcane",
        "Link": "https://example.com"
    }
    response = client.post("/api/v1/fertilizer/recommend", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "predicted_formulation" in data
    assert "Western Maharashtra" in data["scope_warning"]


def test_fertilizer_resolve_image_endpoint(client):
    """Test POST /api/v1/fertilizer/resolve-image."""
    response = client.post("/api/v1/fertilizer/resolve-image", json={"fertilizer_name": "Urea"})
    assert response.status_code == 200
    data = response.json()
    assert "image_url" in data
    assert "source" in data



def test_fertilizer_nearby_shops_endpoint(client, monkeypatch):
    """Test POST /api/v1/fertilizer/nearby-shops."""
    from unittest.mock import Mock
    from app.core.config import settings
    monkeypatch.setattr(settings, "SUPPLIER_PROVIDER", "osm")
    response = Mock(status_code=200)
    response.json.return_value = {"elements": [{
        "type": "node", "id": 321, "lat": 18.521, "lon": 73.857,
        "tags": {"shop": "agrarian", "name": "Test Agricultural Supplies"}
    }]}
    monkeypatch.setattr("requests.post", Mock(return_value=response))
    payload = {"latitude": 18.5204, "longitude": 73.8567, "radius_km": 25.0}
    response = client.post("/api/v1/fertilizer/nearby-shops", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "shops" in data
    assert len(data["shops"]) > 0


def test_fertilizer_ocr_soil_report_endpoint(client):
    """Test POST /api/v1/fertilizer/ocr-soil-report."""
    img = Image.new("RGB", (300, 200), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    files = {"file": ("report.jpg", buf, "image/jpeg")}
    response = client.post("/api/v1/fertilizer/ocr-soil-report", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "extracted_values" in data


def test_fertilizer_soil_visual_scan_endpoint(client):
    """Test POST /api/v1/fertilizer/soil-visual-scan."""
    img = Image.new("RGB", (200, 200), color=(100, 70, 50))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    files = {"file": ("soil.jpg", buf, "image/jpeg")}
    response = client.post("/api/v1/fertilizer/soil-visual-scan", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["observation_type"] == "Visual observation"
    assert "notice" in data



def test_irrigation_prediction_endpoint(client):
    """Test POST /api/v1/irrigation/predict."""
    payload = {
        "SWC": 0.22, "SWC_lag1h": 0.225, "SWC_lag2h": 0.23, "SWC_lag3h": 0.235,
        "SWC_roll6h_mean": 0.23, "Rainfall_mm": 0.0, "Rain_roll6h_sum": 0.0
    }
    response = client.post("/api/v1/irrigation/predict", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "ml_predicted_swc_3h" in data
    assert "persistence_swc_3h" in data
    assert data["persistence_swc_3h"] == 0.22


def test_soil_analysis_endpoint(client):
    """Test POST /api/v1/soil/analyze."""
    payload = {
        "pH(CaCl2)": 6.2, "pH(H2O)": 6.8, "Clay": 25.0, "Silt": 40.0, "Sand": 35.0,
        "CaCO3": 12.0, "P": 18.5, "N": 2.1, "K": 180.0, "EC": 15.0,
        "NUTS_0": "DE", "LC1": "B11"
    }
    response = client.post("/api/v1/soil/analyze", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "predicted_soc" in data
    assert data["unit"] == "g/kg"
    invalid = client.post("/api/v1/soil/analyze", json={**payload, "Sand": 85})
    assert invalid.status_code == 422
    unsupported = client.post("/api/v1/soil/analyze", json={**payload, "NUTS_0": "XX"})
    assert unsupported.status_code == 400


def test_yield_prediction_endpoint(client):
    """Test POST /api/v1/yield/predict."""
    payload = {
        "Crop": "Rice", "Season": "Kharif", "State": "Punjab",
        "Area": 100.0, "Annual_Rainfall": 1200.0, "Fertilizer": 15000.0,
        "Pesticide": 500.0, "Fertilizer_Per_Area": 150.0, "Pesticide_Per_Area": 5.0
    }
    response = client.post("/api/v1/yield/predict", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "predicted_yield" in data


def test_pest_environmental_risk_endpoint(client):
    """Test POST /api/v1/pest/risk."""
    payload = {
        "Temperature": 28.5, "Humidity": 75.0, "Rainfall": 120.0,
        "Crop_Type": "Rice", "Soil_Type": "Clay", "Region": "South"
    }
    response = client.post("/api/v1/pest/risk", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "pest_severity_risk" in data


def test_disease_image_predict_endpoint(client):
    """Test POST /api/v1/disease/predict with generated RGB image."""
    img = Image.new("RGB", (224, 224), color=(73, 109, 137))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)

    files = {"file": ("test_leaf.jpg", buf, "image/jpeg")}
    response = client.post("/api/v1/disease/predict", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "predicted_disease" in data
    assert "image_quality" in data


def test_disease_image_unsupported_type(client):
    """Test POST /api/v1/disease/predict with invalid MIME type."""
    files = {"file": ("test.txt", io.BytesIO(b"hello text"), "text/plain")}
    response = client.post("/api/v1/disease/predict", files=files)
    assert response.status_code == 415


def test_signed_analysis_only_visible_to_its_owner(client):
    from tests.identity import register_headers
    a = register_headers(client, "analysis_owner")
    b = register_headers(client, "second_account")
    payload = {"N": 90, "P": 42, "K": 43, "temperature": 20.87,
               "humidity": 82, "ph": 6.5, "rainfall": 202.9}
    prediction = client.post("/api/v1/crop/recommend", headers=a, json=payload)
    assert prediction.status_code == 200
    url = "/api/v1/farmer/history"
    assert client.get(url, headers=b).json() == []
    assert client.get(url, headers=a).json()[0]["description"] == prediction.json()["prediction"]


def test_generated_visual_samples(client):
    import base64
    from pathlib import Path
    from app.services.model_registry import ModelRegistry

    assets = Path(__file__).resolve().parents[2] / "assets"

    def upload(path, name):
        image = (assets / name).read_bytes()
        response = client.post("/api/v1/" + path, files={"file": ("sample.png", image, "image/png")})
        assert response.status_code == 200
        data = response.json()
        assert data["image_quality"]["is_valid"]
        return data

    leaf = upload("disease/predict?include_gradcam=true", "tomato-leaf-synthetic-test.png")
    assert leaf["predicted_disease"] == "Tomato___Early_blight"
    assert leaf["gradcam_available"]
    heatmap = base64.b64decode(leaf["gradcam_heatmap"].split(",", 1)[1])
    with Image.open(io.BytesIO(heatmap)) as overlay:
        assert overlay.size == tuple(leaf["image_quality"]["resolution"])
        overlay.verify()

    insect = upload("pest/predict", "colorado-potato-beetle-synthetic-test.png")
    labels = str(ModelRegistry().pest_artifact["class_names"]).lower()
    assert "colorado potato beetle" not in labels and "decemlineata" not in labels
    assert insect["predicted_pest"] == "Inconclusive"
    assert insect["warnings"] and len(insect["top_k_predictions"]) == 5
    assert insect["confidence"] == insect["top_k_predictions"][0]["probability"]
