"""
Tests for Model Registry loading and frozen artifact smoke inference.
"""

import pytest
from app.services.model_registry import ModelRegistry


def test_model_registry_startup_and_loading():
    """Verify that ModelRegistry loads all 8 frozen ML artifacts and reports READY."""
    registry = ModelRegistry()
    registry.load_all_models()

    health = registry.get_health_status()
    assert health["status"] in ["healthy", "degraded"]
    models_summary = health["models"]

    # Check that all keys exist
    expected_keys = ["crop", "disease", "fertilizer", "irrigation", "pest_visual", "pest_env", "soil", "yield"]
    for key in expected_keys:
        assert key in models_summary, f"Missing model key {key} in health summary"
        assert models_summary[key] == "READY", f"Model {key} failed to load: {health['details'][key].get('last_error')}"


def test_crop_smoke_inference():
    """Test Crop Recommendation inference."""
    registry = ModelRegistry()
    res = registry.predict_crop({
        "N": 90.0, "P": 42.0, "K": 43.0,
        "temperature": 20.87, "humidity": 82.0,
        "ph": 6.5, "rainfall": 202.9
    })
    assert isinstance(res["prediction"], str)
    assert res["confidence"] > 0.0
    assert len(res["top_k_predictions"]) > 0
    assert "is_plausible" in res


def test_irrigation_smoke_inference():
    """Test Irrigation prediction returning both ML prediction and Persistence baseline."""
    registry = ModelRegistry()
    res = registry.predict_irrigation({
        "SWC": 0.22, "SWC_lag1h": 0.225, "SWC_lag2h": 0.23, "SWC_lag3h": 0.235,
        "SWC_roll6h_mean": 0.23, "Rainfall_mm": 0.0, "Rain_roll6h_sum": 0.0
    })
    assert "ml_predicted_swc_3h" in res
    assert "persistence_swc_3h" in res
    assert res["persistence_swc_3h"] == 0.22
    assert "agronomic_status" in res


def test_soil_smoke_inference():
    """Test Soil Organic Carbon regression with empirical 95% prediction interval."""
    registry = ModelRegistry()
    res = registry.predict_soil({
        "pH(CaCl2)": 6.2, "pH(H2O)": 6.8, "Clay": 25.0, "Silt": 40.0, "Sand": 35.0,
        "CaCO3": 12.0, "P": 18.5, "N": 2.1, "K": 180.0, "EC": 15.0,
        "NUTS_0": "DE", "LC1": "B11"
    })
    assert "predicted_soc" in res
    assert "prediction_interval" in res
    assert res["prediction_interval"]["lower"] <= res["predicted_soc"] <= res["prediction_interval"]["upper"]


def test_yield_smoke_inference():
    """Test Crop Yield regression with empirical prediction interval."""
    registry = ModelRegistry()
    res = registry.predict_yield({
        "Crop": "Rice", "Season": "Kharif", "State": "Punjab",
        "Area": 100.0, "Annual_Rainfall": 1200.0, "Fertilizer": 15000.0,
        "Pesticide": 500.0, "Fertilizer_Per_Area": 150.0, "Pesticide_Per_Area": 5.0
    })
    assert "predicted_yield" in res
    assert "prediction_interval" in res


def test_visual_pest_inference():
    from io import BytesIO
    from PIL import Image

    image = BytesIO()
    Image.effect_noise((256, 256), 65).convert("RGB").save(image, format="PNG")
    result = ModelRegistry().predict_pest_visual(image.getvalue())
    assert result["confidence"] == result["top_k_predictions"][0]["probability"]
    assert 0 <= result["confidence"] <= 1


def test_yield_uses_fitted_categories_and_derived_rates(monkeypatch):
    from app.services.model_registry import _encoded_inputs

    registry = ModelRegistry()
    processor = registry.yield_artifact["preprocessor"]
    inputs = dict(Crop="Cotton", State=" punjab ", Season="Kharif", Area=2,
                  Annual_Rainfall=1200, Fertilizer=50, Pesticide=4,
                  Fertilizer_Per_Area=999, Pesticide_Per_Area=999)
    transform = processor.transform
    observed = {}

    def capture(frame):
        observed.update(frame.iloc[0].to_dict())
        return transform(frame)

    monkeypatch.setattr(processor, "transform", capture)
    registry.predict_yield(inputs)
    assert observed["Crop"] == "Cotton(lint)"
    assert observed["State"] == "Punjab"
    assert observed["Season"] == "Kharif     "
    assert observed["Fertilizer_Per_Area"] == 25
    assert observed["Pesticide_Per_Area"] == 2
    with pytest.raises(ValueError, match="Unsupported Season"):
        _encoded_inputs(processor, dict(observed, Season="Unknown"))


def test_pest_categories():
    registry = ModelRegistry()
    inputs = dict(Temperature=28, Humidity=75, Rainfall=120,
                  Crop_Type="Rice", Soil_Type="Loam", Region="South")
    assert registry.predict_pest_risk(inputs) == registry.predict_pest_risk(dict(inputs, Soil_Type="Loamy"))
    with pytest.raises(ValueError, match="Unsupported Region"):
        registry.predict_pest_risk(dict(inputs, Region="Punjab"))


def test_pest_candidate_decision():
    import numpy as np
    rank = ModelRegistry._rank_pest_candidates
    names = ["1  aphids", "2  beetle", "3  moth"]
    weak = rank(np.array([.35, .4, .25]), names, {})
    assert weak["predicted_pest"] == "Inconclusive"
    assert weak["warnings"]
    assert weak["top_k_predictions"][0] == {"pest_class": "beetle", "probability": .4}
    strong = rank(np.array([.15, .8, .05]), names, {})
    assert strong["predicted_pest"] == "beetle"
    assert not strong["warnings"]
