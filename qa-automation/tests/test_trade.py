import pytest


def test_admin_crop_lifecycle(api, admin):
    crop = api.call("POST", "/api/admin/crops", token=admin, expected=201,
                    json={"name": "QA Wheat", "season": "Rabi", "type": "Grain"})["crop"]
    try:
        assert any(c["_id"] == crop["_id"] for c in api.call("GET", "/api/admin/crops"))
    finally:
        api.call("DELETE", f"/api/admin/crops/{crop['_id']}", token=admin)
    assert not any(c["_id"] == crop["_id"] for c in api.call("GET", "/api/admin/crops"))


def test_admin_user_list_hides_password(api, admin, register):
    account = register()
    users = api.call("GET", "/api/admin/users", token=admin)
    assert any(u["_id"] == account["user"]["id"] for u in users)
    assert all("password" not in u for u in users)


def test_missing_crop_fields(api, admin):
    api.call("POST", "/api/admin/crops", token=admin, json={}, expected=400)


def test_requirement_visibility(api, trade):
    farmer, mill, _, req = trade
    for path, token in [("/api/mill-requirements/my-requirements", mill["token"]),
                        ("/api/mill-requirements/active-requirements", farmer["token"])]:
        assert any(r["_id"] == req["_id"] for r in api.call("GET", path, token=token))


@pytest.mark.parametrize("quantity", [0, 101])
def test_invalid_offer_quantity(api, trade, quantity):
    farmer, _, _, req = trade
    api.call("POST", "/api/sell-offers/create", token=farmer["token"],
             json={"requirementId": req["_id"], "approxQuantitySell": quantity},
             expected=400)


def test_closed_requirement(api, trade):
    farmer, mill, _, req = trade
    api.call("PUT", f"/api/mill-requirements/{req['_id']}/status",
             token=mill["token"], json={"status": "closed"})
    api.call("POST", "/api/sell-offers/create", token=farmer["token"],
             json={"requirementId": req["_id"], "approxQuantitySell": 10}, expected=400)


def test_invalid_requirement_status(api, trade):
    _, mill, _, req = trade
    api.call("PUT", f"/api/mill-requirements/{req['_id']}/status",
             token=mill["token"], json={"status": "unknown"}, expected=400)


@pytest.mark.parametrize("outcome", ["accept", "reject"])
def test_trade_end_to_end(api, admin, trade, outcome):
    farmer, mill, inspector, req = trade
    offer = api.call("POST", "/api/sell-offers/create", token=farmer["token"],
                     expected=201, json={"requirementId": req["_id"],
                                         "approxQuantitySell": 40})
    offer_id = offer["offer"]["_id"]
    assert offer["offer"]["status"] == "pending"
    assert any(o["_id"] == offer_id for o in api.call(
        "GET", "/api/sell-offers/my-offers", token=farmer["token"]))
    inspection = api.call("POST", "/api/inspections/assign", token=admin,
                          expected=201, json={"offerId": offer_id,
                                             "inspectorId": inspector["user"]["id"]})["inspection"]
    path = f"/api/inspections/{inspection['_id']}/complete"
    token = inspector["token"]
    assert any(i["_id"] == inspection["_id"] for i in api.call(
        "GET", "/api/inspections/my-inspections", token=token))
    api.call("PUT", path, token=token, json={"transactionStatus": "unknown"}, expected=400)
    api.call("PUT", path, token=token, expected=400,
             json={"transactionStatus": "accept", "quantityReal": 40,
                   "finalRate": 20, "otpFromFarmer": "invalid"})
    payload = {"transactionStatus": outcome}
    if outcome == "accept":
        payload.update(quantityReal=40, finalRate=20, otpFromFarmer=offer["otp"])
    result = api.call("PUT", path, token=token, json=payload)["inspection"]
    assert result["isTransactionCompleted"] is True
    assert result["amount"] == (800 if outcome == "accept" else 0)
    assert result["transactionStatus"] == outcome
    details = api.call("GET", f"/api/sell-offers/{offer_id}", token=farmer["token"])
    assert details["status"] == outcome
    requirements = api.call("GET", "/api/mill-requirements/my-requirements", token=mill["token"])
    updated = next(r for r in requirements if r["_id"] == req["_id"])
    assert updated["requiredTotalQuantity"] == (60 if outcome == "accept" else 100)


@pytest.mark.security
@pytest.mark.xfail(strict=True, reason="Requirement update lacks ownership check")
def test_other_mill_cannot_close_requirement(api, trade, register):
    _, _, _, req = trade
    other = register("mill_owner")
    response = api.session.put(api.base_url + f"/api/mill-requirements/{req['_id']}/status",
                               headers={"Authorization": "Bearer " + other["token"]},
                               json={"status": "closed"}, timeout=15)
    assert response.status_code in (403, 404)
