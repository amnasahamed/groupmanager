import random
import string
from datetime import datetime, timezone, timedelta
from bson import ObjectId

FIRST_NAMES = [
    "Aisha", "Marco", "Priya", "Chen", "Sofia", "James", "Fatima", "Diego",
    "Yuki", "Olga", "Kwame", "Lina", "Raj", "Emma", "Carlos", "Zara",
    "Tom", "Nina", "Alex", "Mia", "Omar", "Eve", "Leo", "Sara", "Ben",
    "Ivy", "Max", "Lia", "Finn", "Noa"
]

LAST_NAMES = [
    "Khan", "Rossi", "Sharma", "Wang", "Garcia", "Smith", "Hassan", "Lopez",
    "Tanaka", "Petrova", "Mensah", "Mueller", "Patel", "Johnson", "Santos",
    "Ali", "Wilson", "Kim", "Brown", "Fischer", "Ibrahim", "Chen", "Davis",
    "Larsson", "Cohen", "Park", "Okafor", "Singh", "Taylor", "Rivera"
]

MESSAGE_TEXTS = [
    "Hey everyone! How's it going?", "Just finished the report, check your emails",
    "Meeting at 3pm today, don't forget!", "Has anyone seen the latest update?",
    "Great work on the project team!", "Can someone help me with the spreadsheet?",
    "Happy Monday!", "Who's joining for lunch?", "The deadline has been extended to Friday",
    "Please review the document I shared", "Thanks for the quick response!",
    "I'll be offline for the next hour", "New blog post is live, check it out!",
    "Reminder: team standup in 15 minutes", "Does anyone have experience with React?",
    "The client loved our presentation!", "Working from home today",
    "Can we reschedule tomorrow's meeting?", "Just pushed the latest changes to GitHub",
    "Birthday celebrations at 5pm! Don't miss it", "Quick question about the API",
    "I found a bug in the login flow", "The new feature is ready for testing",
    "Great discussion today, thanks all", "Weekend plans anyone?",
    "The server is back up and running", "Please update your profiles",
    "New member joining next week!", "Quarterly review is next Thursday",
    "Don't forget to submit your timesheets", "Coffee run - who wants?",
    "The design mockups look amazing", "Let's brainstorm ideas for the campaign",
    "I'll share the meeting notes shortly", "Anyone free for a quick call?",
    "The numbers are looking good this month!", "Thanks for staying late yesterday",
    "New policy update - please read", "Quick reminder about the dress code",
    "Who's attending the conference?", "The wifi password has been changed",
    "Lunch menu for today looks great", "Can we get more whiteboards?",
    "The app is now live on production!", "Great feedback from the survey",
    "Team outing next Friday!", "Please complete the training module",
    "The budget has been approved", "Congrats to the sales team!",
    "Emergency maintenance tonight at 11pm",
]

TOPICS = [
    "Project Updates", "Team Coordination", "Client Feedback", "Technical Discussion",
    "Social Events", "Policy Changes", "Budget Planning", "Product Launch",
    "Marketing Strategy", "Hiring Updates", "Training Sessions", "Q&A Session",
]


def generate_phone():
    return f"+1{random.randint(2000000000, 9999999999)}"


def random_date_in_range(start, end):
    delta = end - start
    random_seconds = random.randint(0, int(delta.total_seconds()))
    return start + timedelta(seconds=random_seconds)


async def seed_database(db):
    existing_members = await db.members.count_documents({})
    if existing_members > 0:
        return False

    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)

    statuses = ["active"] * 22 + ["warned"] * 4 + ["kicked"] * 2 + ["banned"] * 2
    sub_statuses = ["paid"] * 15 + ["unpaid"] * 6 + ["legacy"] * 5 + ["overdue"] * 4
    random.shuffle(statuses)
    random.shuffle(sub_statuses)

    members = []
    member_ids = []
    for i in range(30):
        member_id = ObjectId()
        member_ids.append(member_id)
        phone = generate_phone()
        total_msgs = random.randint(5, 200)
        total_media = random.randint(0, int(total_msgs * 0.3))
        streak = random.randint(0, 30)
        joined = random_date_in_range(thirty_days_ago - timedelta(days=60), thirty_days_ago)
        last_payment = random_date_in_range(now - timedelta(days=30), now) if sub_statuses[i] == "paid" else None
        warnings = random.randint(0, 3) if statuses[i] in ["warned", "kicked"] else 0

        member = {
            "_id": member_id,
            "whatsapp_id": f"{phone.replace('+', '')}@c.us",
            "name": f"{FIRST_NAMES[i]} {LAST_NAMES[i]}",
            "phone": phone,
            "profile_pic_url": "",
            "status": statuses[i],
            "subscription_status": sub_statuses[i],
            "subscription_type": "legacy" if sub_statuses[i] == "legacy" else "regular",
            "stripe_customer_id": f"cus_{''.join(random.choices(string.ascii_letters, k=14))}" if sub_statuses[i] == "paid" else "",
            "stripe_subscription_id": "",
            "payment_link": "",
            "last_payment_date": last_payment.isoformat() if last_payment else None,
            "next_payment_due": (last_payment + timedelta(days=30)).isoformat() if last_payment else None,
            "warnings_count": warnings,
            "warning_history": [
                {"reason": "Spam", "date": (now - timedelta(days=random.randint(1, 20))).isoformat(), "issued_by": "admin"}
                for _ in range(warnings)
            ],
            "joined_at": joined.isoformat(),
            "left_at": None,
            "is_admin": i == 0,
            "stats": {
                "total_messages": total_msgs,
                "total_media": total_media,
                "total_reactions_received": random.randint(0, 50),
                "current_streak": streak,
                "longest_streak": max(streak, random.randint(streak, streak + 10)),
                "last_active": random_date_in_range(now - timedelta(days=3), now).isoformat(),
            },
        }
        members.append(member)

    await db.members.insert_many(members)

    # Generate 500+ messages over 30 days
    messages = []
    msg_types = ["text"] * 80 + ["image"] * 8 + ["video"] * 4 + ["audio"] * 3 + ["document"] * 3 + ["sticker"] * 2
    for _ in range(550):
        idx = random.randint(0, 29)
        ts = random_date_in_range(thirty_days_ago, now)
        msg_type = random.choice(msg_types)
        body = random.choice(MESSAGE_TEXTS) if msg_type == "text" else f"[{msg_type}]"
        messages.append({
            "whatsapp_msg_id": f"msg_{''.join(random.choices(string.ascii_lowercase + string.digits, k=16))}",
            "member_id": str(member_ids[idx]),
            "member_name": members[idx]["name"],
            "type": msg_type,
            "body": body,
            "has_media": msg_type != "text",
            "media_type": msg_type if msg_type != "text" else None,
            "timestamp": ts.isoformat(),
            "reactions": [],
            "is_reply": random.random() < 0.2,
            "quoted_msg_id": None,
        })

    messages.sort(key=lambda m: m["timestamp"])
    await db.messages.insert_many(messages)

    # Generate 10 daily summaries
    summaries = []
    for day_offset in range(10):
        d = (now - timedelta(days=day_offset + 1))
        date_str = d.strftime("%Y-%m-%d")
        msg_count = random.randint(20, 80)
        active = random.randint(8, 25)
        topics = random.sample(TOPICS, k=random.randint(2, 4))
        notable = random.sample(FIRST_NAMES[:20], k=random.randint(2, 4))
        summaries.append({
            "date": date_str,
            "message_count": msg_count,
            "active_members": active,
            "media_count": random.randint(2, 15),
            "summary_text": f"Today was a productive day with {msg_count} messages from {active} active members. Key discussions revolved around {', '.join(topics)}. Notable contributions from {', '.join(notable)}.",
            "key_topics": topics,
            "notable_contributions": [f"{n} shared valuable insights" for n in notable],
            "posted_to_group": random.random() < 0.7,
            "created_at": d.isoformat(),
        })
    await db.daily_summaries.insert_many(summaries)

    # Generate 50 audit entries
    actions = ["join", "leave", "kick", "warn", "payment", "subscription_change", "settings_change"]
    audit_entries = []
    for _ in range(50):
        action = random.choice(actions)
        idx = random.randint(0, 29)
        ts = random_date_in_range(thirty_days_ago, now)
        detail_map = {
            "join": "Member joined the group",
            "leave": "Member left the group",
            "kick": "Member was removed for policy violation",
            "warn": "Warning issued for inappropriate content",
            "payment": "Payment received via Stripe",
            "subscription_change": "Subscription status updated",
            "settings_change": "Admin updated group settings",
        }
        audit_entries.append({
            "action": action,
            "actor": "admin" if action in ["kick", "warn", "settings_change"] else members[idx]["name"],
            "target_member_id": str(member_ids[idx]),
            "target_member_name": members[idx]["name"],
            "details": detail_map[action],
            "timestamp": ts.isoformat(),
        })
    audit_entries.sort(key=lambda a: a["timestamp"])
    await db.audit_logs.insert_many(audit_entries)

    # Create indexes
    await db.members.create_index("whatsapp_id", unique=True)
    await db.members.create_index("phone")
    await db.messages.create_index("timestamp")
    await db.messages.create_index("member_id")
    await db.daily_summaries.create_index("date", unique=True)
    await db.audit_logs.create_index("timestamp")
    await db.audit_logs.create_index("action")

    return True
