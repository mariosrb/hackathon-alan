"""HTTP route of the barcode scan tab. Mount with `app.include_router(scan.api.router)`."""
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from . import service
from .models import ScannedProduct
from .openfoodfacts import LookupFailed, ProductNotFound, valid_barcode

router = APIRouter(prefix="/products", tags=["scan"])


@router.get("/{barcode}", response_model=ScannedProduct,
            summary="Onglet Scan : couleur (vert, jaune, rouge) d'un produit pour la glycémie")
def scan(barcode: str,
         portion: Optional[float] = Query(None, gt=0, le=2000, description="Grammes (ou ml) mangés ; par défaut la portion de l'étiquette"),
         glucose_mgdl: Optional[float] = Query(None, ge=20, le=600, description="Glycémie actuelle, pour le conseil hypo")):
    if not valid_barcode(barcode):
        raise HTTPException(422, "Code-barres invalide : il faut 8 à 14 chiffres.")
    try:
        return service.scan(barcode, portion, glucose_mgdl)
    except ProductNotFound:
        raise HTTPException(404, "Je ne connais pas ce produit. Tu peux le prendre en photo à la place.") from None
    except LookupFailed as e:
        raise HTTPException(502, str(e)) from None
