import os
import time
import uuid
from urllib.parse import urlsplit

import pytest
import requests


class APIClient:
    def __init__(self, base_url):
        self.base_url = base_url.rstrip("/")
        self.session = requests.Session()

    def call(self, method, path, *, token=None, expected=200, **kwargs):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        response = self.session.request(method, self.base_url + path,
                                        headers=headers, timeout=15, **kwargs)
        assert response.status_code == expected, (
            f"{method} {path}: expected {expected}, got {response.status_code}"
        )
        assert "application/json" in response.headers.get("Content-Type", "")
        return response.json()


@pytest.fixture(scope="session")
def base_url():
    url = os.getenv("QA_BASE_URL", "http://127.0.0.1:5050")
    parsed = urlsplit(url)
    if parsed.scheme not in ("http", "https") or parsed.hostname not in (
        "localhost", "127.0.0.1", "::1"
    ):
        pytest.exit("Use a disposable local test instance, never production.")
    return url.rstrip("/")


@pytest.fixture(scope="session")
def api(base_url):
    client = APIClient(base_url)
    try:
        yield client
    finally:
        client.session.close()


@pytest.fixture
def user_payload():
    def make(role="farmer"):
        unique = uuid.uuid4().hex
        data = dict(name="QA " + role, email=f"qa-{unique}@example.test",
                    phone=str(uuid.uuid4().int % 9000000000 + 1000000000),
                    address="Test address", password="QA-only-password-123!",
                    role=role)
        if role == "mill_owner":
            data.update(licenseNo=unique, millName="QA Mill", millLocation="Test")
        return data
    return make


@pytest.fixture
def register(api, user_payload):
    def make(role="farmer"):
        payload = user_payload(role)
        result = api.call("POST", "/api/auth/register", json=payload, expected=201)
        return {**result, "payload": payload}
    return make


@pytest.fixture(scope="session")
def admin(api):
    credentials = {"email": os.environ["QA_ADMIN_EMAIL"],
                   "password": os.environ["QA_ADMIN_PASSWORD"]}
    # Health endpoint can become ready before initial admin creation finishes.
    for _ in range(30):
        try:
            return api.call("POST", "/api/auth/login", json=credentials)["token"]
        except AssertionError:
            time.sleep(1)
    pytest.fail("Disposable test admin did not become available")


@pytest.fixture
def trade(api, admin, register):
    farmer, mill, inspector = (register(role) for role in
                                ("farmer", "mill_owner", "inspector"))
    for account in (mill, inspector):
        api.call("PUT", f"/api/admin/users/{account['user']['id']}/verify",
                 token=admin, json={"isVerified": True})
    crop = api.call("POST", "/api/admin/crops", token=admin, expected=201,
                    json={"name": "QA Rice", "season": "Kharif", "type": "Grain"})["crop"]
    requirement = api.call("POST", "/api/mill-requirements/create",
                           token=mill["token"], expected=201,
                           json={"cropId": crop["_id"], "quality": 90,
                                 "requiredTotalQuantity": 100, "expectedRate": 20})["requirement"]
    return farmer, mill, inspector, requirement
