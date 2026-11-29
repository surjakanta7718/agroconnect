import pytest


def test_health(api):
    assert api.call("GET", "/health")["message"] == "AgroConnect Backend running"


def test_unknown_api(api):
    api.call("GET", "/api/qa-nonexistent", expected=404)


@pytest.mark.parametrize("role,verified", [("farmer", True), ("mill_owner", False),
                                           ("inspector", False)])
def test_register(register, role, verified):
    result = register(role)
    assert result["user"]["role"] == role
    assert result["user"]["isVerified"] is verified
    assert result["token"]
    assert "password" not in result["user"]


@pytest.mark.parametrize("field", ["name", "email", "phone", "address", "password", "role"])
def test_missing_registration_field(api, user_payload, field):
    payload = user_payload()
    del payload[field]
    api.call("POST", "/api/auth/register", json=payload, expected=400)


@pytest.mark.parametrize("field", ["licenseNo", "millName", "millLocation"])
def test_missing_mill_field(api, user_payload, field):
    payload = user_payload("mill_owner")
    del payload[field]
    api.call("POST", "/api/auth/register", json=payload, expected=400)


def test_duplicate_email(api, register):
    account = register()
    assert api.call("POST", "/api/auth/register", json=account["payload"],
                    expected=400)["error"] == "User already exists"


def test_login(api, register):
    account = register()
    credentials = {k: account["payload"][k] for k in ("email", "password")}
    result = api.call("POST", "/api/auth/login", json=credentials)
    assert result["user"]["id"] == account["user"]["id"]
    assert result["token"]
    assert "password" not in result["user"]


def test_wrong_password(api, register):
    account = register()
    api.call("POST", "/api/auth/login", expected=400,
             json={"email": account["payload"]["email"], "password": "incorrect"})


@pytest.mark.parametrize("payload", [{}, {"email": "qa@example.test"}, {"password": "x"}])
def test_missing_login_fields(api, payload):
    api.call("POST", "/api/auth/login", json=payload, expected=400)


@pytest.mark.parametrize("token", [None, "invalid.jwt.token"])
@pytest.mark.parametrize("path", ["/api/admin/users", "/api/sell-offers/my-offers",
                                  "/api/mill-requirements/my-requirements",
                                  "/api/inspections/my-inspections"])
def test_unauthorized(api, token, path):
    api.call("GET", path, token=token, expected=401)


@pytest.mark.parametrize("method,path", [
    ("GET", "/api/admin/users"), ("POST", "/api/admin/crops"),
    ("GET", "/api/mill-requirements/my-requirements"),
    ("POST", "/api/inspections/assign"), ("GET", "/api/inspections/all")])
def test_farmer_forbidden(api, register, method, path):
    api.call(method, path, token=register()["token"], expected=403)


@pytest.mark.security
@pytest.mark.xfail(strict=True, reason="Public registration currently accepts admin role")
def test_public_admin_registration_blocked(api, user_payload):
    response = api.session.post(api.base_url + "/api/auth/register",
                                json=user_payload("admin"), timeout=15)
    assert response.status_code in (400, 403)
