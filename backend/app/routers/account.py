"""Compte utilisateur : export de ses données et suppression définitive (RGPD)."""
import logging

from fastapi import APIRouter, Depends
from firebase_admin import auth as fb_auth
from google.cloud.firestore_v1.base_query import FieldFilter

from ..auth import AuthUser, current_user
from ..firebase import db, init_firebase
from ..services import calendar as gcal
from ..services import media as media_svc
from ..services.activity import EVENTS
from ..store import load_profile, sub, user_doc, with_id

log = logging.getLogger(__name__)
router = APIRouter(prefix="/account", tags=["compte"])


def _jsonable(value):
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_jsonable(v) for v in value]
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return value


@router.get("/export")
def export_data(user: AuthUser = Depends(current_user)):
    """Toutes les données de l'utilisateur. La clé IA et les jetons Google n'en font jamais partie."""
    profile = load_profile(user.uid, user.email)
    return _jsonable(
        {
            "account": {"uid": user.uid, "email": user.email},
            "profile": profile.model_dump(mode="json"),
            "examples": [with_id(d) for d in sub(user.uid, "examples").stream()],
            "posts": [with_id(d) for d in sub(user.uid, "posts").stream()],
            "media": [with_id(d) for d in sub(user.uid, "media").stream()],
            "ai_key_configured": bool(user_doc(user.uid).collection("private").document("rodium").get().exists),
            "calendar": gcal.status(user.uid),
        }
    )


@router.delete("", status_code=204)
def delete_account(user: AuthUser = Depends(current_user)):
    """Supprime définitivement : événements Google Agenda, fichiers Cloudinary, données Firestore, journal et compte."""
    init_firebase()
    for snap in sub(user.uid, "posts").stream():
        event_id = (snap.to_dict() or {}).get("calendar_event_id")
        if event_id:
            try:
                gcal.delete_event(user.uid, event_id)
            except gcal.CalendarError as exc:
                log.info("Événement non supprimé : %s", exc)
    try:
        gcal.disconnect(user.uid)  # révoque aussi le jeton côté Google
    except Exception:
        log.warning("Déconnexion Google Agenda impossible lors de la suppression", exc_info=True)

    for snap in sub(user.uid, "media").stream():
        data = snap.to_dict() or {}
        try:
            media_svc.destroy(data.get("public_id", ""), data.get("resource_type", "image"))
        except media_svc.MediaError as exc:
            log.warning("Fichier Cloudinary non supprimé : %s", exc)

    db().recursive_delete(user_doc(user.uid))
    for snap in db().collection(EVENTS).where(filter=FieldFilter("uid", "==", user.uid)).stream():
        snap.reference.delete()
    fb_auth.delete_user(user.uid)
