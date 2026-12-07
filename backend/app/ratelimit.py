"""Limitation de débit simple, en mémoire (par processus).

Protège les routes publiques (réinitialisation de mot de passe, connexion admin) contre le spam d'e-mails et les essais en rafale.
Chaque instance du serveur compte de son côté : en multi-instances, la limite effective est multipliée d'autant.
"""
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

from .config import settings

_hits: dict[str, deque] = defaultdict(deque)
_lock = Lock()


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def hit(key: str, limit: int, window: int) -> None:
    """Compte un appel ; lève 429 si `limit` appels ont déjà eu lieu dans les `window` dernières secondes."""
    if not settings.rate_limit_enabled:
        return
    t = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and q[0] <= t - window:
            q.popleft()
        if len(q) >= limit:
            retry = int(window - (t - q[0])) + 1
            raise HTTPException(429, "Trop de tentatives. Réessaie dans quelques minutes.", headers={"Retry-After": str(retry)})
        q.append(t)
        if len(_hits) > 10000:  # évite une croissance sans fin
            for k in [k for k, v in _hits.items() if not v or v[-1] <= t - window]:
                _hits.pop(k, None)


def limiter(name: str, limit: int, window: int):
    """Dépendance FastAPI : limite par adresse IP."""

    def dep(request: Request) -> None:
        hit(f"{name}:{client_ip(request)}", limit, window)

    return dep
