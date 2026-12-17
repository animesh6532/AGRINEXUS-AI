from uuid import uuid4


def register_headers(client, name):
    response = client.post("/api/v1/auth/register", json={
        "email": f"{uuid4().hex}@example.org",
        "full_name": name.replace("_", " ").title(),
        "password": uuid4().hex,
    })
    assert response.status_code == 201, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}
