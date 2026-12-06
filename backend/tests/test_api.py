from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_samples():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "gemini" in data["models"]
    assert data["models"]["gemini"] == "gemini-3.5-flash-lite"

    samples_res = client.get("/api/samples")
    assert samples_res.status_code == 200
    assert len(samples_res.json()["samples"]) >= 3


def test_analyze_customer_portal_demo_grounding():
    text = (
        "We need something for the customer portal, maybe with login and notifications. "
        "Should be scalable and probably mobile too. Let's get a modern, simple version out ASAP."
    )
    res = client.post(
        "/api/analyze",
        json={"raw_request": text, "allow_demo_fallback": True},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["raw_request"] == text
    assert 0 <= body["readiness_score"] <= 100
    assert len(body["vague_terms"]) >= 3
    for req in body["requirements"]:
        if req["status"] in ("confirmed", "unclear") and req["quote"]:
            assert req["quote"].lower() in text.lower()
        if req["status"] == "missing":
            assert req["quote"] is None


def test_contradiction_alert_and_mcq_score_boost():
    text = (
        "Build an ecommerce website like Amazon with multi-vendor checkout, Stripe or Razorpay "
        "payments, product catalog, and admin dashboard. Our total budget is ₹5,000 and we need "
        "everything launched in 2 days."
    )
    res = client.post("/api/analyze", json={"raw_request": text})
    assert res.status_code == 200
    analysis = res.json()
    assert len(analysis["contradictions"]) >= 1
    initial_score = analysis["readiness_score"]

    mcq = analysis["adaptive_mcqs"][0]
    apply_res = client.post(
        "/api/mcq-apply",
        json={
            "analysis": analysis,
            "answers": [{"mcq_id": mcq["id"], "selected_option": mcq["options"][0]}],
        },
    )
    assert apply_res.status_code == 200
    updated = apply_res.json()
    assert updated["readiness_score"] >= initial_score
    assert updated["adaptive_mcqs"][0]["answered_value"] == mcq["options"][0]


def test_chat_and_suggestion_apply():
    text = "Build a modern website quickly for our accounting firm."
    analysis = client.post("/api/analyze", json={"raw_request": text}).json()

    chat_res = client.post(
        "/api/chat",
        json={
            "analysis": analysis,
            "messages": [{"role": "user", "content": "Our launch deadline is 4 weeks."}],
        },
    )
    assert chat_res.status_code == 200
    chat_body = chat_res.json()
    assert chat_body["reply"]
    assert len(chat_body["suggested_updates"]) >= 1

    apply_res = client.post(
        "/api/apply-suggestion",
        json={"analysis": analysis, "suggestion": chat_body["suggested_updates"][0]},
    )
    assert apply_res.status_code == 200
    assert "4 weeks" in apply_res.json()["brief"]["timeline"]


def test_spa_served_and_rewrite_questions():
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "BriefReady" in root_res.text

    text = "We need something for the customer portal, maybe with login."
    analysis = client.post("/api/analyze", json={"raw_request": text}).json()
    rw_res = client.post(
        "/api/rewrite-questions",
        json={
            "raw_request": text,
            "questions": analysis["client_questions"],
            "channel": "whatsapp",
        },
    )
    assert rw_res.status_code == 200
    assert rw_res.json()["formatted_message"]

