import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

pytestmark = pytest.mark.ui


@pytest.fixture
def browser():
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    driver = webdriver.Chrome(options=options)
    try:
        yield driver
    finally:
        driver.quit()


class LoginPage:
    def __init__(self, browser, base_url):
        self.browser = browser
        browser.get(base_url + "/login")
        self.wait = WebDriverWait(browser, 15)

    def login(self, email, password):
        self.wait.until(EC.visibility_of_element_located((By.NAME, "email"))).send_keys(email)
        self.browser.find_element(By.NAME, "password").send_keys(password)
        self.browser.find_element(By.CSS_SELECTOR, "button[type=submit]").click()


def test_login_logout(browser, base_url, register):
    account = register()["payload"]
    page = LoginPage(browser, base_url)
    page.login(account["email"], account["password"])
    page.wait.until(EC.url_contains("/dashboard"))
    page.wait.until(EC.element_to_be_clickable((By.CLASS_NAME, "logout-btn"))).click()
    page.wait.until(EC.url_contains("/login"))


def test_invalid_login(browser, base_url, register):
    account = register()["payload"]
    page = LoginPage(browser, base_url)
    page.login(account["email"], "incorrect")
    error = page.wait.until(EC.visibility_of_element_located((By.CLASS_NAME, "error-message")))
    assert "Invalid credentials" in error.text


def test_dashboard_requires_login(browser, base_url):
    browser.get(base_url + "/dashboard")
    WebDriverWait(browser, 15).until(EC.url_contains("/login"))
