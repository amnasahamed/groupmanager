from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
import bcrypt
import jwt as pyjwt
import base64
import io
import csv
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from bson import ObjectId

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

from seed import seed_database

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT
JWT_SECRET = os.environ.get('JWT_SECRET', 'fallback_secret_change_me')
JWT_ALGORITHM = "HS256"

# WhatsApp mock state
whatsapp_state = {
    "status": "disconnected",
    "selected_group": None,
    "groups": [
        {"id": "group1@g.us", "name": "Tech Innovators Hub", "participants": 30},
        {"id": "group2@g.us", "name": "Marketing Team", "participants": 15},
        {"id": "group3@g.us", "name": "Product Development", "participants": 22},
    ]
}

app = FastAPI(docs_url="/api/docs", openapi_url="/api/openapi.json")
api = APIRouter(prefix="/api")

# ─── Helpers ─────────────────────────────────────────────────────────────────

def serialize(doc):
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if k == "_id":
            out["id"] = str(v)
        elif isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, datetime):
            out[k] = v.isoformat()
        elif isinstance(v, dict):
            out[k] = serialize(v)
        elif isinstance(v, list):
            out[k] = [serialize(i) if isinstance(i, dict) else str(i) if isinstance(i, ObjectId) else i.isoformat() if isinstance(i, datetime) else i for i in v]
        else:
            out[k] = v
    return out

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    return pyjwt.encode(
        {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=24), "type": "access"},
        JWT_SECRET, algorithm=JWT_ALGORITHM
    )

def create_refresh_token(user_id: str) -> str:
    return pyjwt.encode(
        {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"},
        JWT_SECRET, algorithm=JWT_ALGORITHM
    )

async def get_current_user(request: Request):
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(401, "User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

# ─── Auth Routes ─────────────────────────────────────────────────────────────

class AuthRegister(BaseModel):
    email: str
    password: str
    name: str = "Admin"

class AuthLogin(BaseModel):
    email: str
    password: str

@api.post("/auth/register")
async def register(body: AuthRegister, response: Response):
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(body.password),
        "name": body.name,
        "role": "admin",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "settings": {
            "timezone": "UTC",
            "subscription_amount": 9.99,
            "grace_period_days": 7,
            "welcome_message": "Welcome to the group, {name}! Please read the pinned messages.",
            "summary_time": "22:00",
            "openai_api_key": "",
            "stripe_secret_key": "",
            "stripe_webhook_secret": "",
        }
    }
    result = await db.users.insert_one(user_doc)
    uid = str(result.inserted_id)
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"id": uid, "email": email, "name": body.name, "role": "admin"}

@api.post("/auth/login")
async def login(body: AuthLogin, response: Response):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    uid = str(user["_id"])
    access = create_access_token(uid, email)
    refresh = create_refresh_token(uid)
    set_auth_cookies(response, access, refresh)
    return {"id": uid, "email": user["email"], "name": user.get("name", ""), "role": user.get("role", "admin")}

@api.get("/auth/me")
async def auth_me(user=Depends(get_current_user)):
    return user

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@api.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(401, "No refresh token")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(401, "User not found")
        access = create_access_token(str(user["_id"]), user["email"])
        response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=86400, path="/")
        return {"message": "Token refreshed"}
    except pyjwt.InvalidTokenError:
        raise HTTPException(401, "Invalid refresh token")

# ─── WhatsApp Mock Routes ────────────────────────────────────────────────────

@api.get("/whatsapp/status")
async def wa_status(user=Depends(get_current_user)):
    return {"status": whatsapp_state["status"], "selected_group": whatsapp_state["selected_group"]}

@api.get("/whatsapp/qr")
async def wa_qr(user=Depends(get_current_user)):
    # Generate a mock QR code as base64 SVG
    qr_svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
    <rect width="200" height="200" fill="white"/>
    <g fill="black">''' + ''.join(
        f'<rect x="{x*8}" y="{y*8}" width="8" height="8"/>'
        for x in range(25) for y in range(25)
        if ((x * 7 + y * 13 + x * y) % 3 == 0 or (x < 4 and y < 4) or (x > 20 and y < 4) or (x < 4 and y > 20))
    ) + '</g></svg>'
    encoded = base64.b64encode(qr_svg.encode()).decode()
    return {"qr": f"data:image/svg+xml;base64,{encoded}", "status": whatsapp_state["status"]}

@api.post("/whatsapp/connect")
async def wa_connect(user=Depends(get_current_user)):
    whatsapp_state["status"] = "connected"
    return {"status": "connected", "message": "WhatsApp connected successfully"}

@api.post("/whatsapp/disconnect")
async def wa_disconnect(user=Depends(get_current_user)):
    whatsapp_state["status"] = "disconnected"
    whatsapp_state["selected_group"] = None
    return {"status": "disconnected"}

@api.get("/whatsapp/groups")
async def wa_groups(user=Depends(get_current_user)):
    return {"groups": whatsapp_state["groups"]}

@api.post("/whatsapp/select-group")
async def wa_select_group(request: Request, user=Depends(get_current_user)):
    body = await request.json()
    group_id = body.get("group_id")
    group = next((g for g in whatsapp_state["groups"] if g["id"] == group_id), None)
    if not group:
        raise HTTPException(404, "Group not found")
    whatsapp_state["selected_group"] = group
    whatsapp_state["status"] = "connected"
    return {"message": f"Now managing: {group['name']}", "group": group}

@api.post("/whatsapp/send-message")
async def wa_send_message(request: Request, user=Depends(get_current_user)):
    body = await request.json()
    message = body.get("message", "")
    if not message:
        raise HTTPException(400, "Message is required")
    await db.audit_logs.insert_one({
        "action": "message_sent",
        "actor": "admin",
        "target_member_id": None,
        "target_member_name": None,
        "details": f"Admin sent message: {message[:100]}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": "Message sent successfully (mock)", "sent": message}

# ─── Members Routes ──────────────────────────────────────────────────────────

@api.get("/members")
async def list_members(
    status: Optional[str] = None,
    subscription_status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    user=Depends(get_current_user)
):
    query = {}
    if status:
        query["status"] = status
    if subscription_status:
        query["subscription_status"] = subscription_status
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
        ]
    total = await db.members.count_documents(query)
    skip = (page - 1) * limit
    cursor = db.members.find(query).skip(skip).limit(limit).sort("name", 1)
    members = [serialize(doc) async for doc in cursor]
    return {"members": members, "total": total, "page": page, "pages": (total + limit - 1) // limit}

@api.get("/members/{member_id}")
async def get_member(member_id: str, user=Depends(get_current_user)):
    doc = await db.members.find_one({"_id": ObjectId(member_id)})
    if not doc:
        raise HTTPException(404, "Member not found")
    return serialize(doc)

@api.put("/members/{member_id}")
async def update_member(member_id: str, request: Request, user=Depends(get_current_user)):
    body = await request.json()
    body.pop("id", None)
    body.pop("_id", None)
    await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": body})
    doc = await db.members.find_one({"_id": ObjectId(member_id)})
    return serialize(doc)

@api.post("/members/{member_id}/warn")
async def warn_member(member_id: str, request: Request, user=Depends(get_current_user)):
    body = await request.json()
    reason = body.get("reason", "Policy violation")
    doc = await db.members.find_one({"_id": ObjectId(member_id)})
    if not doc:
        raise HTTPException(404, "Member not found")
    warnings = doc.get("warnings_count", 0) + 1
    warning_entry = {"reason": reason, "date": datetime.now(timezone.utc).isoformat(), "issued_by": "admin"}
    new_status = "warned" if warnings < 3 else "kicked"
    await db.members.update_one({"_id": ObjectId(member_id)}, {
        "$set": {"warnings_count": warnings, "status": new_status},
        "$push": {"warning_history": warning_entry}
    })
    await db.audit_logs.insert_one({
        "action": "warn" if warnings < 3 else "kick",
        "actor": "admin",
        "target_member_id": member_id,
        "target_member_name": doc["name"],
        "details": f"Strike {warnings}: {reason}" + (" - Auto-kicked after 3 strikes" if warnings >= 3 else ""),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": f"Warning #{warnings} issued" + (" - Member auto-kicked" if warnings >= 3 else ""), "warnings_count": warnings, "status": new_status}

@api.post("/members/{member_id}/kick")
async def kick_member(member_id: str, request: Request, user=Depends(get_current_user)):
    body = await request.json()
    reason = body.get("reason", "Removed by admin")
    doc = await db.members.find_one({"_id": ObjectId(member_id)})
    if not doc:
        raise HTTPException(404, "Member not found")
    await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": {"status": "kicked", "left_at": datetime.now(timezone.utc).isoformat()}})
    await db.audit_logs.insert_one({
        "action": "kick",
        "actor": "admin",
        "target_member_id": member_id,
        "target_member_name": doc["name"],
        "details": reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": f"{doc['name']} has been kicked"}

@api.post("/members/bulk-action")
async def bulk_action(request: Request, user=Depends(get_current_user)):
    body = await request.json()
    action = body.get("action")
    member_ids = body.get("member_ids", [])
    reason = body.get("reason", "Bulk action by admin")
    results = []
    for mid in member_ids:
        try:
            doc = await db.members.find_one({"_id": ObjectId(mid)})
            if not doc:
                continue
            if action == "warn":
                w = doc.get("warnings_count", 0) + 1
                await db.members.update_one({"_id": ObjectId(mid)}, {
                    "$set": {"warnings_count": w, "status": "warned"},
                    "$push": {"warning_history": {"reason": reason, "date": datetime.now(timezone.utc).isoformat(), "issued_by": "admin"}}
                })
            elif action == "kick":
                await db.members.update_one({"_id": ObjectId(mid)}, {"$set": {"status": "kicked"}})
            await db.audit_logs.insert_one({
                "action": action, "actor": "admin",
                "target_member_id": mid, "target_member_name": doc["name"],
                "details": reason, "timestamp": datetime.now(timezone.utc).isoformat(),
            })
            results.append({"id": mid, "name": doc["name"], "success": True})
        except Exception as e:
            results.append({"id": mid, "success": False, "error": str(e)})
    return {"results": results}

@api.get("/members/{member_id}/history")
async def member_history(member_id: str, user=Depends(get_current_user)):
    audits = await db.audit_logs.find({"target_member_id": member_id}).sort("timestamp", -1).to_list(100)
    messages = await db.messages.find({"member_id": member_id}).sort("timestamp", -1).to_list(50)
    return {"audit": [serialize(a) for a in audits], "messages": [serialize(m) for m in messages]}

# ─── Subscriptions Routes ────────────────────────────────────────────────────

@api.get("/subscriptions")
async def list_subscriptions(user=Depends(get_current_user)):
    members = await db.members.find({}, {"_id": 1, "name": 1, "phone": 1, "subscription_status": 1, "subscription_type": 1, "last_payment_date": 1, "next_payment_due": 1, "payment_link": 1, "stripe_customer_id": 1}).to_list(1000)
    return {"subscriptions": [serialize(m) for m in members]}

@api.get("/subscriptions/overview")
async def subscriptions_overview(user=Depends(get_current_user)):
    pipeline = [{"$group": {"_id": "$subscription_status", "count": {"$sum": 1}}}]
    results = await db.members.aggregate(pipeline).to_list(10)
    overview = {"paid": 0, "unpaid": 0, "legacy": 0, "overdue": 0, "total": 0}
    for r in results:
        if r["_id"] in overview:
            overview[r["_id"]] = r["count"]
        overview["total"] += r["count"]
    return overview

@api.post("/subscriptions/{member_id}/create-payment-link")
async def create_payment_link(member_id: str, request: Request, user=Depends(get_current_user)):
    member = await db.members.find_one({"_id": ObjectId(member_id)})
    if not member:
        raise HTTPException(404, "Member not found")
    body = await request.json()
    origin_url = body.get("origin_url", "")
    settings = (await db.users.find_one({"email": user["email"]})) or {}
    amount = settings.get("settings", {}).get("subscription_amount", 9.99)
    stripe_key = os.environ.get("STRIPE_API_KEY", "")
    if not stripe_key:
        raise HTTPException(400, "Stripe not configured")
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
        success_url = f"{origin_url}/subscriptions?session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{origin_url}/subscriptions"
        host_url = str(request.base_url).rstrip("/")
        webhook_url = f"{host_url}/api/webhooks/stripe"
        checkout = StripeCheckout(api_key=stripe_key, webhook_url=webhook_url)
        req = CheckoutSessionRequest(
            amount=float(amount),
            currency="usd",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={"member_id": member_id, "member_name": member["name"]}
        )
        session = await checkout.create_checkout_session(req)
        await db.payment_transactions.insert_one({
            "session_id": session.session_id,
            "member_id": member_id,
            "member_name": member["name"],
            "amount": float(amount),
            "currency": "usd",
            "payment_status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": {"payment_link": session.url}})
        return {"url": session.url, "session_id": session.session_id}
    except Exception as e:
        logger.error(f"Stripe error: {e}")
        raise HTTPException(500, f"Failed to create payment link: {str(e)}")

@api.get("/subscriptions/checkout-status/{session_id}")
async def checkout_status(session_id: str, user=Depends(get_current_user)):
    stripe_key = os.environ.get("STRIPE_API_KEY", "")
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        checkout = StripeCheckout(api_key=stripe_key, webhook_url="")
        status = await checkout.get_checkout_status(session_id)
        if status.payment_status == "paid":
            tx = await db.payment_transactions.find_one({"session_id": session_id})
            if tx and tx.get("payment_status") != "paid":
                await db.payment_transactions.update_one({"session_id": session_id}, {"$set": {"payment_status": "paid"}})
                if tx.get("member_id"):
                    now = datetime.now(timezone.utc)
                    await db.members.update_one({"_id": ObjectId(tx["member_id"])}, {"$set": {
                        "subscription_status": "paid",
                        "last_payment_date": now.isoformat(),
                        "next_payment_due": (now + timedelta(days=30)).isoformat(),
                    }})
        return {"status": status.status, "payment_status": status.payment_status, "amount_total": status.amount_total, "currency": status.currency}
    except Exception as e:
        logger.error(f"Checkout status error: {e}")
        raise HTTPException(500, str(e))

@api.put("/subscriptions/{member_id}/set-legacy")
async def set_legacy(member_id: str, user=Depends(get_current_user)):
    await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": {"subscription_status": "legacy", "subscription_type": "legacy"}})
    await db.audit_logs.insert_one({
        "action": "subscription_change", "actor": "admin",
        "target_member_id": member_id, "target_member_name": "",
        "details": "Marked as legacy member", "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": "Member marked as legacy"}

# ─── Messages Routes ─────────────────────────────────────────────────────────

@api.get("/messages")
async def list_messages(
    member_id: Optional[str] = None,
    msg_type: Optional[str] = None,
    date: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    user=Depends(get_current_user)
):
    query = {}
    if member_id:
        query["member_id"] = member_id
    if msg_type:
        query["type"] = msg_type
    if date:
        query["timestamp"] = {"$gte": f"{date}T00:00:00", "$lte": f"{date}T23:59:59"}
    if search:
        query["body"] = {"$regex": search, "$options": "i"}
    total = await db.messages.count_documents(query)
    skip = (page - 1) * limit
    cursor = db.messages.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    msgs = [serialize(doc) async for doc in cursor]
    return {"messages": msgs, "total": total, "page": page, "pages": (total + limit - 1) // limit}

@api.get("/messages/today")
async def today_messages(user=Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    query = {"timestamp": {"$gte": f"{today}T00:00:00"}}
    msgs = await db.messages.find(query).sort("timestamp", -1).to_list(500)
    return {"messages": [serialize(m) for m in msgs], "count": len(msgs)}

# ─── Webhooks ────────────────────────────────────────────────────────────────

@api.post("/webhooks/whatsapp-message")
async def wa_message_webhook(request: Request):
    body = await request.json()
    await db.messages.insert_one(body)
    if body.get("member_id"):
        await db.members.update_one(
            {"_id": ObjectId(body["member_id"]) if ObjectId.is_valid(body["member_id"]) else None},
            {"$inc": {"stats.total_messages": 1}, "$set": {"stats.last_active": datetime.now(timezone.utc).isoformat()}}
        )
    return {"status": "received"}

@api.post("/webhooks/whatsapp-event")
async def wa_event_webhook(request: Request):
    body = await request.json()
    await db.audit_logs.insert_one({
        "action": body.get("event", "unknown"),
        "actor": body.get("member_name", "system"),
        "target_member_id": body.get("member_id"),
        "target_member_name": body.get("member_name"),
        "details": body.get("details", ""),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"status": "received"}

@api.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    stripe_key = os.environ.get("STRIPE_API_KEY", "")
    if not stripe_key:
        raise HTTPException(400, "Stripe not configured")
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        body_bytes = await request.body()
        checkout = StripeCheckout(api_key=stripe_key, webhook_url="")
        sig = request.headers.get("Stripe-Signature", "")
        event = await checkout.handle_webhook(body_bytes, sig)
        if event.payment_status == "paid":
            tx = await db.payment_transactions.find_one({"session_id": event.session_id})
            if tx and tx.get("payment_status") != "paid":
                await db.payment_transactions.update_one({"session_id": event.session_id}, {"$set": {"payment_status": "paid"}})
                if tx.get("member_id"):
                    now = datetime.now(timezone.utc)
                    await db.members.update_one({"_id": ObjectId(tx["member_id"])}, {"$set": {
                        "subscription_status": "paid",
                        "last_payment_date": now.isoformat(),
                        "next_payment_due": (now + timedelta(days=30)).isoformat(),
                    }})
        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Stripe webhook error: {e}")
        return {"status": "error", "message": str(e)}

# ─── Summaries Routes ────────────────────────────────────────────────────────

@api.get("/summaries")
async def list_summaries(user=Depends(get_current_user)):
    summaries = await db.daily_summaries.find({}, {"_id": 0}).sort("date", -1).to_list(100)
    return {"summaries": summaries}

@api.get("/summaries/{date}")
async def get_summary(date: str, user=Depends(get_current_user)):
    doc = await db.daily_summaries.find_one({"date": date}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Summary not found")
    return doc

@api.post("/summaries/generate")
async def generate_summary(user=Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    msgs = await db.messages.find({"timestamp": {"$gte": f"{today}T00:00:00"}}).to_list(1000)
    if not msgs:
        msgs = await db.messages.find({}).sort("timestamp", -1).to_list(100)
    messages_text = "\n".join([f"{m.get('member_name', 'Unknown')} ({m.get('timestamp', '')[:16]}): {m.get('body', '')}" for m in msgs[:200]])
    if not messages_text:
        messages_text = "No messages today."
    llm_key = os.environ.get("EMERGENT_LLM_KEY", "")
    admin_settings = await db.users.find_one({"email": user.get("email")})
    if admin_settings and admin_settings.get("settings", {}).get("openai_api_key"):
        llm_key = admin_settings["settings"]["openai_api_key"]
    summary_text = f"Summary for {today}: {len(msgs)} messages exchanged. The group was active with various discussions."
    if llm_key:
        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage
            chat = LlmChat(
                api_key=llm_key,
                session_id=f"summary-{today}-{datetime.now().timestamp()}",
                system_message="You are a WhatsApp group analyst. Summarize today's group conversation. Include: Key topics discussed, Important decisions or announcements, Notable contributions (mention member names), Interesting discussions, Stats: total messages, active members, media shared. Keep it concise, friendly, and informative."
            )
            chat.with_model("openai", "gpt-4o-mini")
            response = await chat.send_message(UserMessage(text=messages_text))
            summary_text = response
        except Exception as e:
            logger.error(f"LLM summary error: {e}")
            summary_text = f"Auto-generated summary for {today}: {len(msgs)} messages from group members covering various topics."
    unique_members = set(m.get("member_name") for m in msgs if m.get("member_name"))
    media_count = sum(1 for m in msgs if m.get("has_media"))
    summary_doc = {
        "date": today,
        "message_count": len(msgs),
        "active_members": len(unique_members),
        "media_count": media_count,
        "summary_text": summary_text,
        "key_topics": [],
        "notable_contributions": list(unique_members)[:5],
        "posted_to_group": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.daily_summaries.update_one({"date": today}, {"$set": summary_doc}, upsert=True)
    return summary_doc

# ─── Analytics Routes ────────────────────────────────────────────────────────

@api.get("/analytics/message-volume")
async def message_volume(days: int = 30, user=Depends(get_current_user)):
    start = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    pipeline = [
        {"$match": {"timestamp": {"$gte": start}}},
        {"$addFields": {"date_str": {"$substr": ["$timestamp", 0, 10]}}},
        {"$group": {"_id": "$date_str", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    results = await db.messages.aggregate(pipeline).to_list(100)
    return {"data": [{"date": r["_id"], "count": r["count"]} for r in results]}

@api.get("/analytics/active-hours")
async def active_hours(user=Depends(get_current_user)):
    pipeline = [
        {"$addFields": {"hour": {"$substr": ["$timestamp", 11, 2]}}},
        {"$addFields": {"dow": {"$substr": ["$timestamp", 0, 10]}}},
        {"$group": {"_id": {"hour": "$hour"}, "count": {"$sum": 1}}},
        {"$sort": {"_id.hour": 1}}
    ]
    results = await db.messages.aggregate(pipeline).to_list(50)
    hours = {str(i).zfill(2): 0 for i in range(24)}
    for r in results:
        h = r["_id"]["hour"]
        hours[h] = r["count"]
    return {"data": [{"hour": h, "count": c} for h, c in hours.items()]}

@api.get("/analytics/media-ratio")
async def media_ratio(user=Depends(get_current_user)):
    total = await db.messages.count_documents({})
    media = await db.messages.count_documents({"has_media": True})
    text = total - media
    return {"data": [{"type": "Text", "count": text}, {"type": "Media", "count": media}]}

@api.get("/analytics/member-activity")
async def member_activity(user=Depends(get_current_user)):
    members = await db.members.find({}, {"stats.total_messages": 1}).to_list(1000)
    active = moderate = lurker = inactive = 0
    for m in members:
        msgs = m.get("stats", {}).get("total_messages", 0)
        if msgs > 100:
            active += 1
        elif msgs > 30:
            moderate += 1
        elif msgs > 5:
            lurker += 1
        else:
            inactive += 1
    return {"data": [
        {"category": "Active (100+)", "count": active},
        {"category": "Moderate (30-100)", "count": moderate},
        {"category": "Lurker (5-30)", "count": lurker},
        {"category": "Inactive (<5)", "count": inactive},
    ]}

@api.get("/analytics/growth")
async def growth(user=Depends(get_current_user)):
    pipeline = [
        {"$addFields": {"join_date": {"$substr": ["$joined_at", 0, 10]}}},
        {"$group": {"_id": "$join_date", "joins": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    results = await db.members.aggregate(pipeline).to_list(100)
    return {"data": [{"date": r["_id"], "joins": r["joins"], "leaves": 0} for r in results]}

# ─── Leaderboard Routes ─────────────────────────────────────────────────────

@api.get("/leaderboard")
async def leaderboard(period: str = "all", user=Depends(get_current_user)):
    members = await db.members.find({"status": {"$ne": "banned"}}).to_list(1000)
    scored = []
    for m in members:
        s = m.get("stats", {})
        msgs = s.get("total_messages", 0)
        media = s.get("total_media", 0)
        reactions = s.get("total_reactions_received", 0)
        streak = s.get("current_streak", 0)
        score = msgs * 1 + media * 2 + reactions * 3 + streak * 1
        scored.append({
            "id": str(m["_id"]),
            "name": m["name"],
            "phone": m.get("phone", ""),
            "profile_pic_url": m.get("profile_pic_url", ""),
            "messages": msgs,
            "media": media,
            "reactions": reactions,
            "streak": streak,
            "score": score,
        })
    scored.sort(key=lambda x: x["score"], reverse=True)
    for i, item in enumerate(scored):
        item["rank"] = i + 1
    return {"leaderboard": scored}

@api.get("/leaderboard/member/{member_id}")
async def member_leaderboard(member_id: str, user=Depends(get_current_user)):
    lb = await leaderboard(user=user)
    entry = next((e for e in lb["leaderboard"] if e["id"] == member_id), None)
    if not entry:
        raise HTTPException(404, "Member not found in leaderboard")
    return entry

@api.post("/leaderboard/post-to-group")
async def post_leaderboard(user=Depends(get_current_user)):
    lb = await leaderboard(user=user)
    top = lb["leaderboard"][:10]
    text = "🏆 *Group Leaderboard*\n\n"
    medals = ["🥇", "🥈", "🥉"]
    for item in top:
        prefix = medals[item["rank"] - 1] if item["rank"] <= 3 else f"#{item['rank']}"
        text += f"{prefix} {item['name']} — {item['score']} pts ({item['messages']} msgs)\n"
    await db.audit_logs.insert_one({
        "action": "leaderboard_posted", "actor": "admin",
        "target_member_id": None, "target_member_name": None,
        "details": "Leaderboard posted to group", "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": "Leaderboard posted (mock)", "text": text}

# ─── Audit Routes ────────────────────────────────────────────────────────────

@api.get("/audit")
async def list_audit(
    action: Optional[str] = None,
    member_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    user=Depends(get_current_user)
):
    query = {}
    if action:
        query["action"] = action
    if member_id:
        query["target_member_id"] = member_id
    if start_date or end_date:
        ts_q = {}
        if start_date:
            ts_q["$gte"] = f"{start_date}T00:00:00"
        if end_date:
            ts_q["$lte"] = f"{end_date}T23:59:59"
        query["timestamp"] = ts_q
    total = await db.audit_logs.count_documents(query)
    skip = (page - 1) * limit
    cursor = db.audit_logs.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    logs = [serialize(doc) async for doc in cursor]
    return {"logs": logs, "total": total, "page": page, "pages": (total + limit - 1) // limit}

@api.get("/audit/export")
async def export_audit(user=Depends(get_current_user)):
    logs = await db.audit_logs.find({}).sort("timestamp", -1).to_list(10000)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Timestamp", "Action", "Actor", "Target", "Details"])
    for log in logs:
        writer.writerow([log.get("timestamp", ""), log.get("action", ""), log.get("actor", ""), log.get("target_member_name", ""), log.get("details", "")])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=audit_log.csv"}
    )

# ─── Settings Routes ─────────────────────────────────────────────────────────

@api.get("/settings")
async def get_settings(user=Depends(get_current_user)):
    u = await db.users.find_one({"email": user["email"]}, {"_id": 0, "settings": 1})
    return u.get("settings", {}) if u else {}

@api.put("/settings")
async def update_settings(request: Request, user=Depends(get_current_user)):
    body = await request.json()
    await db.users.update_one({"email": user["email"]}, {"$set": {"settings": body}})
    await db.audit_logs.insert_one({
        "action": "settings_change", "actor": "admin",
        "target_member_id": None, "target_member_name": None,
        "details": "Admin settings updated", "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {"message": "Settings updated", "settings": body}

# ─── Public Routes ───────────────────────────────────────────────────────────

@api.get("/public/insights")
async def public_insights():
    total_members = await db.members.count_documents({"status": "active"})
    total_msgs = await db.messages.count_documents({})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_msgs = await db.messages.count_documents({"timestamp": {"$gte": f"{today}T00:00:00"}})
    return {"total_members": total_members, "total_messages": total_msgs, "today_messages": today_msgs}

@api.get("/public/leaderboard")
async def public_leaderboard():
    members = await db.members.find({"status": {"$ne": "banned"}}).to_list(1000)
    scored = []
    for m in members:
        s = m.get("stats", {})
        score = s.get("total_messages", 0) + s.get("total_media", 0) * 2 + s.get("total_reactions_received", 0) * 3 + s.get("current_streak", 0)
        scored.append({"name": m["name"], "score": score, "messages": s.get("total_messages", 0)})
    scored.sort(key=lambda x: x["score"], reverse=True)
    return {"leaderboard": scored[:20]}

@api.get("/public/member/{phone}")
async def public_member(phone: str):
    member = await db.members.find_one({"phone": phone}, {"_id": 0, "name": 1, "stats": 1, "joined_at": 1, "status": 1})
    if not member:
        raise HTTPException(404, "Member not found")
    return member

# ─── Dashboard Stats ─────────────────────────────────────────────────────────

@api.get("/dashboard/stats")
async def dashboard_stats(user=Depends(get_current_user)):
    total_members = await db.members.count_documents({})
    active_members = await db.members.count_documents({"status": "active"})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_msgs = await db.messages.count_documents({"timestamp": {"$gte": f"{today}T00:00:00"}})
    paid = await db.members.count_documents({"subscription_status": "paid"})
    total_msgs = await db.messages.count_documents({})
    warned = await db.members.count_documents({"status": "warned"})
    recent_audit = await db.audit_logs.find({}).sort("timestamp", -1).to_list(10)
    # Message volume last 7 days
    seven_days_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    vol_pipeline = [
        {"$match": {"timestamp": {"$gte": seven_days_ago}}},
        {"$addFields": {"date_str": {"$substr": ["$timestamp", 0, 10]}}},
        {"$group": {"_id": "$date_str", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    volume = await db.messages.aggregate(vol_pipeline).to_list(10)
    return {
        "total_members": total_members,
        "active_members": active_members,
        "messages_today": today_msgs,
        "paid_members": paid,
        "total_messages": total_msgs,
        "warned_members": warned,
        "recent_activity": [serialize(a) for a in recent_audit],
        "message_volume": [{"date": v["_id"], "count": v["count"]} for v in volume],
    }

# ─── App Setup ───────────────────────────────────────────────────────────────

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    logger.info("Starting GroupPulse backend...")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@grouppulse.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "settings": {
                "timezone": "UTC",
                "subscription_amount": 9.99,
                "grace_period_days": 7,
                "welcome_message": "Welcome to the group, {name}!",
                "summary_time": "22:00",
                "openai_api_key": "",
                "stripe_secret_key": "",
                "stripe_webhook_secret": "",
            }
        })
        logger.info(f"Admin seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
    # Seed demo data
    seeded = await seed_database(db)
    if seeded:
        logger.info("Demo data seeded successfully")
    # Create indexes
    await db.users.create_index("email", unique=True)
    # Write test credentials
    try:
        Path("/app/memory").mkdir(exist_ok=True)
        Path("/app/memory/test_credentials.md").write_text(
            f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Auth Endpoints\n- POST /api/auth/login\n- POST /api/auth/register\n- GET /api/auth/me\n- POST /api/auth/logout\n"
        )
    except Exception:
        pass

@app.on_event("shutdown")
async def shutdown():
    client.close()
