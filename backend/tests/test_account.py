from app.firebase import db


def _setup(client, user):
    client.put(
        "/api/profile",
        json={"themes": ["Leadership"], "start_date": "2026-11-02", "end_date": "2026-11-08", "posts_per_week": 1},
        headers=user["headers"],
    )


def test_edited_drafts_survive_regeneration(client, user, fake_ai):
    _setup(client, user)
    post = client.post("/api/posts/generate", headers=user["headers"]).json()["posts"][0]
    client.patch(f"/api/posts/{post['id']}", json={"content": "Mon texte retravaillé à la main"}, headers=user["headers"])
    posts = client.post("/api/posts/generate", headers=user["headers"]).json()["posts"]
    ids = [p["id"] for p in client.get("/api/posts", headers=user["headers"]).json()]
    assert post["id"] in ids and len(ids) == 1 + len(posts)


def test_export_has_no_secrets(client, user, fake_ai):
    _setup(client, user)
    client.post("/api/posts/generate", headers=user["headers"])
    r = client.get("/api/account/export", headers=user["headers"])
    assert r.status_code == 200
    body = r.json()
    assert body["account"]["uid"] == user["uid"] and body["posts"]
    assert "cipher" not in r.text and "refresh_token" not in r.text


def test_delete_account_removes_everything(client, user, fake_ai):
    _setup(client, user)
    client.post("/api/posts/generate", headers=user["headers"])
    assert client.delete("/api/account", headers=user["headers"]).status_code == 204
    assert not db().collection("users").document(user["uid"]).get().exists
    assert client.get("/api/profile", headers=user["headers"]).status_code == 401
