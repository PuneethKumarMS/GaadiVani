import asyncio
import base64
import json
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path

import requests
from dotenv import load_dotenv
from emergentintegrations.llm.chat import ImageContent, LlmChat, StreamDone, TextDelta, UserMessage
from fastapi import APIRouter, FastAPI, File, HTTPException, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from pymongo import ASCENDING, IndexModel
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]

INDEXES: dict[str, list[IndexModel]] = {
    "receipts": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
}

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "gaadivani"
ALLOWED_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif"}
MAX_BYTES = 8 * 1024 * 1024
storage_key: str | None = None


def init_storage(force: bool = False) -> str:
    global storage_key
    if storage_key and not force:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": os.environ.get("EMERGENT_LLM_KEY")}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def _storage_call(method: str, path: str, **kwargs) -> requests.Response:
    for attempt in range(2):
        resp = requests.request(method, f"{STORAGE_URL}/objects/{path}",
                                headers={"X-Storage-Key": init_storage(force=attempt > 0), **kwargs.pop("headers", {})},
                                timeout=120, **kwargs)
        if resp.status_code != 404 or attempt:
            resp.raise_for_status()
            return resp
    raise RuntimeError("unreachable")


def put_object(path: str, data: bytes, content_type: str) -> dict:
    return _storage_call("PUT", path, headers={"Content-Type": content_type}, data=data).json()


def get_object(path: str) -> bytes:
    return _storage_call("GET", path).content


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


class ReceiptOut(BaseModel):
    id: str
    content_type: str
    size: int
    created_at: str


app = FastAPI()
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"app": "GaadiVani", "status": "ok"}


@api_router.post("/receipts", response_model=ReceiptOut)
async def upload_receipt(file: UploadFile = File(...)):
    content_type = file.content_type or ""
    if content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only image bills are allowed")
    data = await file.read()
    if not data or len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image must be under 8 MB")
    receipt_id = str(uuid.uuid4())
    path = f"{APP_NAME}/receipts/{receipt_id}.{ALLOWED_TYPES[content_type]}"
    try:
        result = await run_in_threadpool(put_object, path, data, content_type)
    except Exception as exc:
        logger.error("receipt upload failed: %s", exc)
        raise HTTPException(status_code=502, detail="Cloud storage unavailable")
    doc = ReceiptOut(id=receipt_id, content_type=content_type, size=result.get("size", len(data)),
                     created_at=datetime.now(timezone.utc).isoformat())
    await db.receipts.insert_one({**doc.model_dump(), "storage_path": result["path"],
                                  "original_filename": file.filename, "is_deleted": False})
    return doc


SLIP_PROMPT = (
    "You read Indian fuel pump slips (diesel/HSD bills). Look at the image and reply with ONLY a JSON object: "
    '{"litres": number|null, "rate": number|null, "amount": number|null, "pump_name": string|null}. '
    "litres = volume dispensed, rate = price per litre in INR, amount = total INR paid, pump_name = station name and place. "
    "Use null for anything you cannot read. No markdown, no extra text."
)


def _to_num(v) -> float | None:
    try:
        n = float(str(v).replace(",", "").replace("₹", "").strip())
        return round(n, 2) if n > 0 else None
    except (TypeError, ValueError):
        return None


class FuelReadingOut(BaseModel):
    litres: float | None
    rate: float | None
    amount: float | None
    pumpName: str | None


@api_router.post("/receipts/scan", response_model=FuelReadingOut)
async def scan_fuel_slip(file: UploadFile = File(...)):
    if (file.content_type or "") not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only image bills are allowed")
    data = await file.read()
    if not data or len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image must be under 8 MB")
    chat = LlmChat(api_key=os.environ.get("EMERGENT_LLM_KEY"), session_id=f"slip-{uuid.uuid4()}",
                   system_message=SLIP_PROMPT).with_model("gemini", "gemini-3-flash-preview")
    text = ""
    try:
        async for ev in chat.stream_message(UserMessage(text="Read this pump slip.",
                                                        file_contents=[ImageContent(image_base64=base64.b64encode(data).decode())])):
            if isinstance(ev, TextDelta):
                text += ev.content
            elif isinstance(ev, StreamDone):
                break
    except Exception as exc:
        logger.error("slip scan failed: %s", exc)
        raise HTTPException(status_code=502, detail="Slip reader unavailable")
    match = re.search(r"\{.*\}", text, re.S)
    try:
        parsed = json.loads(match.group(0)) if match else {}
    except json.JSONDecodeError:
        parsed = {}
    pump = parsed.get("pump_name")
    return FuelReadingOut(litres=_to_num(parsed.get("litres")), rate=_to_num(parsed.get("rate")),
                          amount=_to_num(parsed.get("amount")), pumpName=str(pump).strip() if pump else None)


@api_router.get("/receipts/{receipt_id}")
async def get_receipt(receipt_id: str):
    record = await db.receipts.find_one({"id": receipt_id, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Receipt not found")
    try:
        data = await run_in_threadpool(get_object, record["storage_path"])
    except Exception as exc:
        logger.error("receipt download failed: %s", exc)
        raise HTTPException(status_code=502, detail="Cloud storage unavailable")
    return Response(content=data, media_type=record["content_type"], headers={"Cache-Control": "private, max-age=86400"})


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    try:
        await run_in_threadpool(init_storage)
        logger.info("Storage initialized")
    except Exception as exc:
        logger.error("Storage init failed: %s", exc)


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
