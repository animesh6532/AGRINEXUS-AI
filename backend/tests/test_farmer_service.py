"""
Unit tests for Farmer Profile, Farm, Field, Crop, and Farm Intelligence endpoints/services.
"""

import pytest
from tests.identity import register_headers
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import models, connection
from app.core.dependencies import get_db

# Create an in-memory SQLite database engine for testing
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_db():
    models.Base.metadata.create_all(bind=engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    models.Base.metadata.drop_all(bind=engine)
    app.dependency_overrides.pop(get_db, None)


client = TestClient(app)


def test_farmer_profile_create_and_get():
    # 1. Get default profile
    headers = register_headers(client, "test_user_1")
    res = client.get("/api/v1/farmer/profile", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["user_id"] == client.get("/api/v1/auth/me", headers=headers).json()["user"]["id"]
    assert data["full_name"] in ("Default Farmer", "Test User 1")

    # 2. Update profile
    update_res = client.put(
        "/api/v1/farmer/profile",
        json={"full_name": "Animesh Farmer", "preferred_language": "bn"},
        headers=headers,
    )
    assert update_res.status_code == 200
    updated_data = update_res.json()
    assert updated_data["full_name"] == "Animesh Farmer"
    assert updated_data["preferred_language"] == "bn"


def test_farm_field_crop_hierarchy_and_dashboard():
    headers = register_headers(client, "test_user_scenario1")

    # Step 1: Create Farm
    farm_res = client.post(
        "/api/v1/farmer/farms",
        json={
            "farm_name": "Main Green Farm",
            "location_name": "North 24 Parganas, West Bengal",
            "latitude": 22.7,
            "longitude": 88.4,
            "area_value": 5.0,
            "area_unit": "acre",
        },
        headers=headers,
    )
    assert farm_res.status_code == 200
    farm = farm_res.json()
    farm_id = farm["id"]
    assert farm["farm_name"] == "Main Green Farm"
    assert farm["total_area_m2"] == pytest.approx(5.0 * 4046.86, rel=1e-3)

    # Step 2: Create Fields
    field_a_res = client.post(
        "/api/v1/farmer/fields",
        json={
            "farm_id": farm_id,
            "field_name": "Field A",
            "area_value": 2.0,
            "area_unit": "acre",
            "soil_type": "Clay Loam",
            "soil_test_available": True,
            "ph": 6.5,
            "ph_provenance": "MEASURED",
            "nitrogen": 90.0,
            "nitrogen_provenance": "MEASURED",
        },
        headers=headers,
    )
    assert field_a_res.status_code == 200
    field_a = field_a_res.json()
    field_a_id = field_a["id"]

    field_b_res = client.post(
        "/api/v1/farmer/fields",
        json={
            "farm_id": farm_id,
            "field_name": "Field B",
            "area_value": 3.0,
            "area_unit": "acre",
            "soil_type": "Sandy Loam",
            "soil_test_available": False,
        },
        headers=headers,
    )
    assert field_b_res.status_code == 200
    field_b_id = field_b_res.json()["id"]

    # Step 3: Add Crops (Rice to Field A, Potato to Field B)
    crop_a_res = client.post(
        "/api/v1/farmer/crops",
        json={
            "field_id": field_a_id,
            "crop_name": "Rice",
            "sowing_date": "2026-08-15",
            "growth_stage": "Vegetative",
            "status": "ACTIVE",
        },
        headers=headers,
    )
    assert crop_a_res.status_code == 200

    crop_b_res = client.post(
        "/api/v1/farmer/crops",
        json={
            "field_id": field_b_id,
            "crop_name": "Potato",
            "sowing_date": "2026-09-01",
            "growth_stage": "Early Growth",
            "status": "ACTIVE",
        },
        headers=headers,
    )
    assert crop_b_res.status_code == 200

    # Step 4: Fetch Aggregated Farm Command Center Dashboard
    dash_res = client.get("/api/v1/farmer/dashboard", headers=headers)
    assert dash_res.status_code == 200
    dash = dash_res.json()

    assert dash["total_farm_area"] == 5.0
    assert dash["active_crops_count"] == 2
    assert dash["fields_count"] == 2

    # Active Crops Cards
    crop_names = [card["crop_name"] for card in dash["active_crop_cards"]]
    assert "Rice" in crop_names
    assert "Potato" in crop_names

    # Soil Intelligence - Test Scenario 4 (pH=6.5 measured, N=90 measured, P=unknown, K=unknown)
    soil_impact_rice = next(s for s in dash["soil_impacts"] if s["crop_name"] == "Rice")
    assert "6.5" in soil_impact_rice["ph_status"]
    assert "MEASURED" in soil_impact_rice["ph_status"]
    assert "90.0" in soil_impact_rice["n_status"]
    assert soil_impact_rice["p_status"] == "Unknown"

    # Soil Intelligence - Test Scenario 5 (No soil test for Field B / Potato)
    soil_impact_potato = next(s for s in dash["soil_impacts"] if s["crop_name"] == "Potato")
    assert "Soil test recommended" in soil_impact_potato["impact_text"]

    # Market Watch - Separate for Rice vs Potato
    mkt_crops = [m["crop_name"] for m in dash["market_watch"]]
    assert "Rice" in mkt_crops
    assert "Potato" in mkt_crops


def test_edit_crop_updates_intelligence():
    headers = register_headers(client, "test_user_scenario2")

    # Setup Farm + Field + Rice
    farm = client.post("/api/v1/farmer/farms", json={"farm_name": "Farm X", "latitude": 22.0, "longitude": 88.0, "area_value": 2.0}, headers=headers).json()
    field = client.post("/api/v1/farmer/fields", json={"farm_id": farm["id"], "field_name": "Field X", "area_value": 2.0}, headers=headers).json()
    crop = client.post("/api/v1/farmer/crops", json={"field_id": field["id"], "crop_name": "Rice", "status": "ACTIVE"}, headers=headers).json()

    # Verify Rice is present
    dash1 = client.get("/api/v1/farmer/dashboard", headers=headers).json()
    assert any(card["crop_name"] == "Rice" for card in dash1["active_crop_cards"])

    # Edit Rice -> Tomato
    edit_res = client.put(f"/api/v1/farmer/crops/{crop['id']}", json={"crop_name": "Tomato"}, headers=headers)
    assert edit_res.status_code == 200

    # Verify Rice is gone and Tomato is present
    dash2 = client.get("/api/v1/farmer/dashboard", headers=headers).json()
    crop_names2 = [card["crop_name"] for card in dash2["active_crop_cards"]]
    assert "Rice" not in crop_names2
    assert "Tomato" in crop_names2


def test_authorization_isolation():
    headers_user_a = register_headers(client, "user_a")
    headers_user_b = register_headers(client, "user_b")

    # User A creates farm
    farm_a_res = client.post(
        "/api/v1/farmer/farms",
        json={"farm_name": "User A Farm", "area_value": 4.0, "latitude": 22.5, "longitude": 88.5},
        headers=headers_user_a,
    )
    assert farm_a_res.status_code == 200
    farm_a = farm_a_res.json()
    farm_a_id = farm_a["id"]

    # User B attempts to edit User A's farm -> 404
    edit_res = client.put(f"/api/v1/farmer/farms/{farm_a_id}", json={"farm_name": "Hacked Farm"}, headers=headers_user_b)
    assert edit_res.status_code == 404

    # User B attempts to delete User A's farm -> 404
    del_res = client.delete(f"/api/v1/farmer/farms/{farm_a_id}", headers=headers_user_b)
    assert del_res.status_code == 404

    # User A's farm remains intact
    get_dash_a = client.get("/api/v1/farmer/dashboard", headers=headers_user_a).json()
    assert get_dash_a["farmer"]["farms"][0]["farm_name"] == "User A Farm"


def test_null_soil_updates_and_provenance():
    headers = register_headers(client, "soil_test_user")

    farm_res = client.post(
        "/api/v1/farmer/farms",
        json={"farm_name": "Soil Farm", "area_value": 5.0, "latitude": 22.5, "longitude": 88.5},
        headers=headers,
    )
    assert farm_res.status_code == 200
    farm = farm_res.json()

    field_res = client.post(
        "/api/v1/farmer/fields",
        json={
            "farm_id": farm["id"],
            "field_name": "Test Field",
            "soil_test_available": True,
            "nitrogen": 120.0,
            "nitrogen_provenance": "MEASURED",
            "area_value": 1.0,
        },
        headers=headers,
    )
    assert field_res.status_code == 200
    field = field_res.json()

    assert field["soil_data"]["nitrogen"]["value"] == 120.0
    assert field["soil_data"]["nitrogen"]["provenance"] == "MEASURED"

    # Now clear nitrogen explicitly
    updated_field_res = client.put(
        f"/api/v1/farmer/fields/{field['id']}",
        json={"nitrogen": None, "nitrogen_provenance": "UNKNOWN"},
        headers=headers,
    )
    assert updated_field_res.status_code == 200
    updated_field = updated_field_res.json()

    assert updated_field["soil_data"]["nitrogen"]["value"] is None
    assert updated_field["soil_data"]["nitrogen"]["provenance"] == "UNKNOWN"


def test_area_unit_conversions():
    headers = register_headers(client, "area_test_user")

    farm_ha_res = client.post(
        "/api/v1/farmer/farms",
        json={"farm_name": "Hectare Farm", "area_value": 2.0, "area_unit": "hectare", "latitude": 22.5, "longitude": 88.5},
        headers=headers,
    )
    assert farm_ha_res.status_code == 200
    farm_ha = farm_ha_res.json()

    assert farm_ha["total_area_m2"] == pytest.approx(20000.0, rel=1e-3)


def test_location_separation_and_data_quality_consistency():
    headers = register_headers(client, "loc_sep_user")

    # Initial dashboard with minimal default profile -> low completeness, no fake fields
    dash_empty = client.get("/api/v1/farmer/dashboard", headers=headers).json()
    assert dash_empty["fields_count"] == 0
    assert dash_empty["active_crops_count"] == 0
    assert dash_empty["today_status"]["water_summary"] == "No active crops registered"
    assert dash_empty["data_quality"]["soil_availability"] == "Unavailable (No fields registered)"
    assert dash_empty["data_quality"]["profile_completeness_pct"] < 50.0

    # Update profile with real name + registered farmer address
    client.put(
        "/api/v1/farmer/profile",
        json={
            "full_name": "Santanu Maity",
            "phone": "+919876543210",
            "location": "Sahid Matangini, Purba Medinipur, West Bengal",
        },
        headers=headers,
    )

    # Create a saved farm in Purba Medinipur
    farm = client.post(
        "/api/v1/farmer/farms",
        json={
            "farm_name": "Purba Medinipur Farm",
            "location_name": "Sahid Matangini, Purba Medinipur",
            "latitude": 22.34,
            "longitude": 87.86,
            "area_value": 2.5,
            "area_unit": "acre",
        },
        headers=headers,
    ).json()

    # Fetch dashboard with a different selected location override (Barasat)
    dash_override = client.get(
        "/api/v1/farmer/dashboard",
        params={"lat": 22.72, "lon": 88.48, "display_name": "Barasat, North 24 Parganas, West Bengal", "farm_id": farm["id"]},
        headers=headers,
    ).json()

    # Dashboard override uses Barasat for telemetry without overwriting DB farm or registered farmer address
    assert dash_override["location"]["display_name"] == "Barasat, North 24 Parganas, West Bengal"
    assert dash_override["location"]["source"] == "SELECTED_FARM_OVERRIDE"
    assert dash_override["farmer"]["location"] == "Sahid Matangini, Purba Medinipur, West Bengal"
    assert dash_override["farmer"]["farms"][0]["location_name"] == "Sahid Matangini, Purba Medinipur"

    # Fetching without override restores canonical saved farm location
    dash_canonical = client.get("/api/v1/farmer/dashboard", headers=headers).json()
    assert dash_canonical["location"]["display_name"] == "Sahid Matangini, Purba Medinipur"
    assert dash_canonical["location"]["source"] == "FARM_RECORD"
    assert dash_canonical["data_quality"]["profile_completeness_pct"] > dash_empty["data_quality"]["profile_completeness_pct"]


def test_canonical_summary_and_multi_farm_switching():
    headers = register_headers(client, "multi_farm_user")

    # Step 1: Create Farm A (2 fields, 2 active crops on field 1, 1 active crop on field 2)
    farm_a = client.post(
        "/api/v1/farmer/farms",
        json={"farm_name": "Farm Alpha", "location_name": "Champadali, North 24 Parganas", "latitude": 22.71, "longitude": 88.45, "area_value": 4.0},
        headers=headers,
    ).json()

    farm_b = client.post(
        "/api/v1/farmer/farms",
        json={"farm_name": "Farm Beta", "location_name": "Barasat, West Bengal", "latitude": 22.72, "longitude": 88.48, "area_value": 6.0},
        headers=headers,
    ).json()

    # Fields on Farm A
    f_a1 = client.post("/api/v1/farmer/fields", json={"farm_id": farm_a["id"], "field_name": "Field A1", "area_value": 2.0}, headers=headers).json()
    f_a2 = client.post("/api/v1/farmer/fields", json={"farm_id": farm_a["id"], "field_name": "Field A2", "area_value": 2.0}, headers=headers).json()

    # Field on Farm B
    f_b1 = client.post("/api/v1/farmer/fields", json={"farm_id": farm_b["id"], "field_name": "Field B1", "area_value": 6.0}, headers=headers).json()

    # Crop on Farm A Field A1
    client.post("/api/v1/farmer/crops", json={"field_id": f_a1["id"], "crop_name": "Rice", "status": "ACTIVE"}, headers=headers)
    # Crop on Farm B Field B1
    client.post("/api/v1/farmer/crops", json={"field_id": f_b1["id"], "crop_name": "Potato", "status": "ACTIVE"}, headers=headers)

    # Dashboard with Farm A selected
    dash_a = client.get(f"/api/v1/farmer/dashboard?farm_id={farm_a['id']}", headers=headers).json()
    assert dash_a["summary"]["farmCount"] == 2
    assert dash_a["summary"]["fieldCount"] == 2
    assert dash_a["summary"]["activeCropCount"] == 1
    assert dash_a["summary"]["activeCropFieldCount"] == 1
    assert dash_a["location"]["display_name"] == "Champadali, North 24 Parganas"
    assert dash_a["system_status"]["overall"] in ("Operational", "Degraded")

    # Dashboard with Farm B selected
    dash_b = client.get(f"/api/v1/farmer/dashboard?farm_id={farm_b['id']}", headers=headers).json()
    assert dash_b["summary"]["farmCount"] == 2
    assert dash_b["summary"]["fieldCount"] == 1
    assert dash_b["summary"]["activeCropCount"] == 1
    assert dash_b["summary"]["activeCropFieldCount"] == 1
    assert dash_b["location"]["display_name"] == "Barasat, West Bengal"
    assert dash_b["active_crop_cards"][0]["crop_name"] == "Potato"


