# AgroConnect Python QA automation

Black-box REST API and browser tests for the existing Express/React application.
No Python backend is needed.

## Run locally
Use a disposable database only. The suite creates users and trading records and
does not delete all of them individually. Never point it at production.

From repository root (Bash):
```sh
export JWT_SECRET=qa-local-only-secret-not-for-production
export ADMIN_EMAIL=qa-admin@example.test
export ADMIN_PASSWORD=qa-local-only-password
export QA_ADMIN_EMAIL="$ADMIN_EMAIL"
export QA_ADMIN_PASSWORD="$ADMIN_PASSWORD"
docker compose -p agroconnect-qa up --build -d --wait
python -m venv qa-automation/.venv
source qa-automation/.venv/bin/activate
pip install -r qa-automation/requirements.txt
cd qa-automation
pytest -m 'not ui' --html=reports/api.html --self-contained-html --junitxml=reports/api.xml
pytest -m ui --html=reports/ui.html --self-contained-html
cd ..
docker compose -p agroconnect-qa down -v
```
Chrome/Chromium is required for UI tests; Selenium Manager resolves the driver.
Ensure ports 5050 and 8080 are free. The compose project name isolates its volumes.
On PowerShell use $env:NAME = "value" and the venv Scripts/Activate.ps1 script.

## Coverage
Health, API routing, registration validation, login, duplicate email, JWT,
role permissions, crop lifecycle, password redaction, requirements, offers,
inspection acceptance/rejection, OTP mismatch, quantity and amount consistency,
and Selenium login/logout/protected-route scenarios.

Strict xfail tests document source-inspected security defects: public admin
registration and missing ownership checks on requirement updates. An unexpected
pass fails the suite so the marker can be removed when the backend is fixed.
These are suspected defects until the suite is executed. The existing backend
also logs login passwords; remove that logging before using real credentials.

CI runs against a disposable local Docker Compose stack and uploads HTML/JUnit
reports. Existing AWS deployment is not modified; require the QA check through
branch protection if you want it to act as a merge gate.
