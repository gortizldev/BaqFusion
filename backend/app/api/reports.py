from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.routing import APIRoute

from ..dependencies import active_snapshot
from ..repositories.snapshot import Snapshot
from ..services.ml_lab import Unavailable as EvidenceUnavailable
from ..services.optimization import SolverUnavailable
from ..services.reports import generator, source
from ..services.reports.access import GENERATE, READ, ReportAccess, current_access
from ..services.reports.models import CSVInput, PDFInput, Catalog
from ..services.reports.scenarios import BusyReport

MAX_BODY_BYTES = 16 * 1024


class ReportsRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def limited(request: Request):
            received = 0

            async def receive():
                nonlocal received
                message = await request.receive()
                received += len(message.get("body", b""))
                if received > MAX_BODY_BYTES:
                    raise HTTPException(413)
                return message

            return await handle(Request(request.scope, receive))

        return limited


router = APIRouter(prefix="/api/v1/reports", tags=["BAQ Reports"], route_class=ReportsRoute)
Access = Annotated[ReportAccess, Depends(current_access)]
Data = Annotated[Snapshot, Depends(active_snapshot)]


@router.get("/catalogo", response_model=Catalog, operation_id="consultarCatalogoInformes")
def catalog(access: Access, data: Data):
    access.require(READ)
    return source.catalog(data, access)


def attachment(data, access, body, media_type, build):
    access.require(READ, GENERATE)
    access.require_data(body.tipo)
    if access.zones is not None:
        if body.tipo == "inmueble":
            row = data.provider.properties.get(body.id_inmueble)
            if row is None or row["id_zona"] not in access.zones:
                raise HTTPException(404)
        elif body.tipo == "optimizacion":
            plan = data.twin.verified_plan["plans"].get(body.parametros.id_plan)
            if plan is None:
                raise HTTPException(404)
            access.require_zone(plan["id_zona"])
        elif body.tipo == "simulacion":
            access.require_zone(body.escenario.id_zona)
        else:
            access.require_zone(body.id_zona)
    try:
        filename, payload = build(data, body)
        if len(payload) > generator.MAX_FILE_BYTES:
            raise source.OversizedReport
    except source.MissingReport:
        raise HTTPException(404) from None
    except source.OversizedReport:
        raise HTTPException(413) from None
    except source.InvalidReport as error:
        raise HTTPException(422, str(error)) from None
    except BusyReport:
        raise HTTPException(429, headers={"Retry-After": "1"}) from None
    except EvidenceUnavailable:
        raise HTTPException(503, "El informe experimental ML-001 no está disponible.") from None
    except SolverUnavailable:
        raise HTTPException(503, "El solucionador no entregó un resultado utilizable.") from None
    return Response(payload, media_type=media_type, headers={
        "Content-Disposition": f'attachment; filename="{filename}"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
    })


def binary(media_type):
    return {200: {"description": "Archivo generado desde el snapshot activo.",
                  "headers": {"Content-Disposition": {"schema": {"type": "string"}}},
                  "content": {media_type: {"schema": {"type": "string", "format": "binary"}}}}}


@router.post("/generar", response_class=Response, responses=binary("application/pdf"), operation_id="generarInformePdf")
def generate(body: PDFInput, request: Request, access: Access, data: Data):
    return attachment(data, access, body, "application/pdf",
                      lambda data, body: generator.generate(data, body, request.app.state.settings))


@router.post("/exportar", response_class=Response, responses=binary("text/csv"), operation_id="exportarInformeCsv")
def export(body: CSVInput, access: Access, data: Data):
    return attachment(data, access, body, "text/csv; charset=utf-8", generator.export)
