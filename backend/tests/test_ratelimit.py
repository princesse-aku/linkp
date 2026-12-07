import pytest
from fastapi import HTTPException

from app import ratelimit
from app.config import settings


@pytest.fixture
def limits_on(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", True)
    ratelimit._hits.clear()
    yield
    ratelimit._hits.clear()


def test_blocks_after_limit(limits_on):
    for _ in range(3):
        ratelimit.hit("k", 3, 60)
    with pytest.raises(HTTPException) as exc:
        ratelimit.hit("k", 3, 60)
    assert exc.value.status_code == 429
    assert "Retry-After" in exc.value.headers


def test_keys_are_independent(limits_on):
    for _ in range(3):
        ratelimit.hit("a", 3, 60)
    ratelimit.hit("b", 3, 60)


def test_disabled_by_setting(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_enabled", False)
    for _ in range(50):
        ratelimit.hit("x", 1, 60)


def test_media_urls_must_be_https():
    from pydantic import ValidationError

    from app.schemas import PostUpdate

    PostUpdate(media_urls=['https://res.cloudinary.com/a.png'])
    for bad in ('javascript:alert(1)', 'http://x.test/a.png', 'data:image/png;base64,AAA'):
        with pytest.raises(ValidationError):
            PostUpdate(media_urls=[bad])


def test_upload_content_must_match_type():
    from app.services import media

    media.validate('image/png', 8, b'\x89PNG\r\n\x1a\n')
    with pytest.raises(media.MediaError):
        media.validate('image/png', 4, b'MZ\x90\x00')
