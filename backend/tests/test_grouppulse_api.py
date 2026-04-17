"""
GroupPulse API Tests
Tests for all backend API endpoints including auth, members, messages, subscriptions,
moderation, analytics, leaderboard, summaries, audit, settings, and WhatsApp mock routes.
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@grouppulse.com"
ADMIN_PASSWORD = "admin123"

# Module-level session to maintain cookies
_session = None

def get_authenticated_session():
    """Get or create authenticated session"""
    global _session
    if _session is None:
        _session = requests.Session()
        _session.headers.update({"Content-Type": "application/json"})
        response = _session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
    return _session


@pytest.fixture(scope="module")
def api_client():
    """Shared requests session with cookies"""
    return get_authenticated_session()


class TestHealthAndAuth:
    """Authentication endpoint tests"""
    
    def test_login_success(self):
        """Test login with valid credentials"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        print(f"✓ Login successful for {ADMIN_EMAIL}")
    
    def test_login_invalid_credentials(self):
        """Test login with wrong password"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✓ Invalid credentials rejected correctly")
    
    def test_auth_me(self, api_client):
        """Test getting current user info"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == ADMIN_EMAIL
        print(f"✓ Auth me returned user: {data['email']}")
    
    def test_logout_and_relogin(self):
        """Test logout endpoint"""
        session = requests.Session()
        # First login
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        # Then logout
        response = session.post(f"{BASE_URL}/api/auth/logout")
        assert response.status_code == 200
        assert response.json()["message"] == "Logged out"
        print("✓ Logout successful")


class TestDashboard:
    """Dashboard stats endpoint tests"""
    
    def test_dashboard_stats(self, api_client):
        """Test dashboard stats returns all required metrics"""
        response = api_client.get(f"{BASE_URL}/api/dashboard/stats")
        assert response.status_code == 200
        data = response.json()
        
        # Verify all required fields
        assert "total_members" in data
        assert "active_members" in data
        assert "messages_today" in data
        assert "paid_members" in data
        assert "total_messages" in data
        assert "recent_activity" in data
        assert "message_volume" in data
        
        # Verify seed data (30 members)
        assert data["total_members"] == 30
        print(f"✓ Dashboard stats: {data['total_members']} members, {data['total_messages']} messages")


class TestMembers:
    """Members CRUD endpoint tests"""
    
    def test_list_members(self, api_client):
        """Test listing all members"""
        response = api_client.get(f"{BASE_URL}/api/members")
        assert response.status_code == 200
        data = response.json()
        
        assert "members" in data
        assert "total" in data
        assert data["total"] == 30  # Seed data has 30 members
        assert len(data["members"]) > 0
        print(f"✓ Listed {data['total']} members")
    
    def test_list_members_with_filters(self, api_client):
        """Test filtering members by status"""
        response = api_client.get(f"{BASE_URL}/api/members?status=active")
        assert response.status_code == 200
        data = response.json()
        
        # All returned members should be active
        for member in data["members"]:
            assert member["status"] == "active"
        print(f"✓ Filtered active members: {len(data['members'])}")
    
    def test_list_members_with_search(self, api_client):
        """Test searching members"""
        response = api_client.get(f"{BASE_URL}/api/members?search=a")
        assert response.status_code == 200
        data = response.json()
        assert "members" in data
        print(f"✓ Search returned {len(data['members'])} members")
    
    def test_get_single_member(self, api_client):
        """Test getting a single member by ID"""
        # First get list to get an ID
        list_response = api_client.get(f"{BASE_URL}/api/members?limit=1")
        assert list_response.status_code == 200
        member_id = list_response.json()["members"][0]["id"]
        
        response = api_client.get(f"{BASE_URL}/api/members/{member_id}")
        assert response.status_code == 200
        data = response.json()
        
        assert data["id"] == member_id
        assert "name" in data
        assert "phone" in data
        assert "status" in data
        print(f"✓ Got member: {data['name']}")
    
    def test_member_history(self, api_client):
        """Test getting member history"""
        list_response = api_client.get(f"{BASE_URL}/api/members?limit=1")
        assert list_response.status_code == 200
        member_id = list_response.json()["members"][0]["id"]
        
        response = api_client.get(f"{BASE_URL}/api/members/{member_id}/history")
        assert response.status_code == 200
        data = response.json()
        
        assert "audit" in data
        assert "messages" in data
        print(f"✓ Member history: {len(data['audit'])} audit entries, {len(data['messages'])} messages")


class TestMessages:
    """Messages endpoint tests"""
    
    def test_list_messages(self, api_client):
        """Test listing messages"""
        response = api_client.get(f"{BASE_URL}/api/messages")
        assert response.status_code == 200
        data = response.json()
        
        assert "messages" in data
        assert "total" in data
        assert data["total"] >= 550  # Seed data has 550 messages
        print(f"✓ Listed {data['total']} messages")
    
    def test_list_messages_with_type_filter(self, api_client):
        """Test filtering messages by type"""
        response = api_client.get(f"{BASE_URL}/api/messages?msg_type=text")
        assert response.status_code == 200
        data = response.json()
        
        for msg in data["messages"]:
            assert msg["type"] == "text"
        print(f"✓ Filtered text messages: {len(data['messages'])}")
    
    def test_today_messages(self, api_client):
        """Test getting today's messages"""
        response = api_client.get(f"{BASE_URL}/api/messages/today")
        assert response.status_code == 200
        data = response.json()
        
        assert "messages" in data
        assert "count" in data
        print(f"✓ Today's messages: {data['count']}")


class TestSubscriptions:
    """Subscriptions endpoint tests"""
    
    def test_list_subscriptions(self, api_client):
        """Test listing all subscriptions"""
        response = api_client.get(f"{BASE_URL}/api/subscriptions")
        assert response.status_code == 200
        data = response.json()
        
        assert "subscriptions" in data
        assert len(data["subscriptions"]) == 30
        print(f"✓ Listed {len(data['subscriptions'])} subscriptions")
    
    def test_subscriptions_overview(self, api_client):
        """Test subscription overview stats"""
        response = api_client.get(f"{BASE_URL}/api/subscriptions/overview")
        assert response.status_code == 200
        data = response.json()
        
        assert "paid" in data
        assert "unpaid" in data
        assert "legacy" in data
        assert "overdue" in data
        assert "total" in data
        assert data["total"] == 30
        print(f"✓ Subscription overview: paid={data['paid']}, unpaid={data['unpaid']}, legacy={data['legacy']}")
    
    def test_set_legacy(self, api_client):
        """Test setting a member as legacy"""
        # Get a non-legacy member
        list_response = api_client.get(f"{BASE_URL}/api/members?subscription_status=unpaid&limit=1")
        assert list_response.status_code == 200
        members = list_response.json()["members"]
        if not members:
            pytest.skip("No unpaid members to test")
        
        member_id = members[0]["id"]
        response = api_client.put(f"{BASE_URL}/api/subscriptions/{member_id}/set-legacy")
        assert response.status_code == 200
        assert "legacy" in response.json()["message"].lower()
        print(f"✓ Set member {member_id} as legacy")


class TestModeration:
    """Moderation endpoint tests (warn, kick)"""
    
    def test_warn_member(self, api_client):
        """Test issuing a warning to a member"""
        # Get an active member
        list_response = api_client.get(f"{BASE_URL}/api/members?status=active&limit=1")
        assert list_response.status_code == 200
        members = list_response.json()["members"]
        if not members:
            pytest.skip("No active members to test")
        
        member_id = members[0]["id"]
        response = api_client.post(f"{BASE_URL}/api/members/{member_id}/warn", json={
            "reason": "Test warning"
        })
        assert response.status_code == 200
        data = response.json()
        
        assert "warnings_count" in data
        assert "message" in data
        print(f"✓ Warning issued: {data['message']}")


class TestAnalytics:
    """Analytics endpoint tests"""
    
    def test_message_volume(self, api_client):
        """Test message volume analytics"""
        response = api_client.get(f"{BASE_URL}/api/analytics/message-volume?days=30")
        assert response.status_code == 200
        data = response.json()
        
        assert "data" in data
        assert isinstance(data["data"], list)
        print(f"✓ Message volume: {len(data['data'])} data points")
    
    def test_active_hours(self, api_client):
        """Test active hours analytics"""
        response = api_client.get(f"{BASE_URL}/api/analytics/active-hours")
        assert response.status_code == 200
        data = response.json()
        
        assert "data" in data
        assert len(data["data"]) == 24  # 24 hours
        print(f"✓ Active hours: {len(data['data'])} hours")
    
    def test_media_ratio(self, api_client):
        """Test media ratio analytics"""
        response = api_client.get(f"{BASE_URL}/api/analytics/media-ratio")
        assert response.status_code == 200
        data = response.json()
        
        assert "data" in data
        types = [d["type"] for d in data["data"]]
        assert "Text" in types
        assert "Media" in types
        print(f"✓ Media ratio: {data['data']}")
    
    def test_member_activity(self, api_client):
        """Test member activity analytics"""
        response = api_client.get(f"{BASE_URL}/api/analytics/member-activity")
        assert response.status_code == 200
        data = response.json()
        
        assert "data" in data
        categories = [d["category"] for d in data["data"]]
        assert any("Active" in c for c in categories)
        print(f"✓ Member activity: {len(data['data'])} categories")
    
    def test_growth(self, api_client):
        """Test growth analytics"""
        response = api_client.get(f"{BASE_URL}/api/analytics/growth")
        assert response.status_code == 200
        data = response.json()
        
        assert "data" in data
        print(f"✓ Growth data: {len(data['data'])} data points")


class TestLeaderboard:
    """Leaderboard endpoint tests"""
    
    def test_leaderboard(self, api_client):
        """Test getting leaderboard"""
        response = api_client.get(f"{BASE_URL}/api/leaderboard")
        assert response.status_code == 200
        data = response.json()
        
        assert "leaderboard" in data
        # At least 25 members (some may be kicked/banned during tests)
        assert len(data["leaderboard"]) >= 25
        
        # Verify ranking
        for i, entry in enumerate(data["leaderboard"]):
            assert entry["rank"] == i + 1
            assert "score" in entry
            assert "messages" in entry
        print(f"✓ Leaderboard: {len(data['leaderboard'])} entries")
    
    def test_member_leaderboard(self, api_client):
        """Test getting specific member's leaderboard position"""
        # Get a member ID
        list_response = api_client.get(f"{BASE_URL}/api/members?limit=1")
        assert list_response.status_code == 200
        member_id = list_response.json()["members"][0]["id"]
        
        response = api_client.get(f"{BASE_URL}/api/leaderboard/member/{member_id}")
        assert response.status_code == 200
        data = response.json()
        
        assert "rank" in data
        assert "score" in data
        print(f"✓ Member leaderboard position: rank {data['rank']}")
    
    def test_post_leaderboard(self, api_client):
        """Test posting leaderboard to group (mock)"""
        response = api_client.post(f"{BASE_URL}/api/leaderboard/post-to-group")
        assert response.status_code == 200
        data = response.json()
        
        assert "message" in data
        assert "text" in data
        print(f"✓ Leaderboard posted (mock)")


class TestSummaries:
    """Daily summaries endpoint tests"""
    
    def test_list_summaries(self, api_client):
        """Test listing summaries"""
        response = api_client.get(f"{BASE_URL}/api/summaries")
        assert response.status_code == 200
        data = response.json()
        
        assert "summaries" in data
        assert len(data["summaries"]) >= 10  # Seed data has 10 summaries
        print(f"✓ Listed {len(data['summaries'])} summaries")
    
    def test_get_summary_by_date(self, api_client):
        """Test getting a specific summary by date"""
        # First get list to get a date
        list_response = api_client.get(f"{BASE_URL}/api/summaries")
        assert list_response.status_code == 200
        summaries = list_response.json()["summaries"]
        if not summaries:
            pytest.skip("No summaries to test")
        
        date = summaries[0]["date"]
        response = api_client.get(f"{BASE_URL}/api/summaries/{date}")
        assert response.status_code == 200
        data = response.json()
        
        assert data["date"] == date
        assert "summary_text" in data
        assert "message_count" in data
        print(f"✓ Got summary for {date}")
    
    def test_generate_summary(self, api_client):
        """Test generating a new summary"""
        response = api_client.post(f"{BASE_URL}/api/summaries/generate")
        assert response.status_code == 200
        data = response.json()
        
        assert "date" in data
        assert "summary_text" in data
        assert "message_count" in data
        print(f"✓ Generated summary for {data['date']}")


class TestAuditLog:
    """Audit log endpoint tests"""
    
    def test_list_audit(self, api_client):
        """Test listing audit logs"""
        response = api_client.get(f"{BASE_URL}/api/audit")
        assert response.status_code == 200
        data = response.json()
        
        assert "logs" in data
        assert "total" in data
        assert data["total"] >= 50  # Seed data has 50 audit entries
        print(f"✓ Listed {data['total']} audit entries")
    
    def test_list_audit_with_filter(self, api_client):
        """Test filtering audit logs by action"""
        response = api_client.get(f"{BASE_URL}/api/audit?action=join")
        assert response.status_code == 200
        data = response.json()
        
        for log in data["logs"]:
            assert log["action"] == "join"
        print(f"✓ Filtered join actions: {len(data['logs'])}")
    
    def test_export_audit(self, api_client):
        """Test exporting audit log as CSV"""
        response = api_client.get(f"{BASE_URL}/api/audit/export")
        assert response.status_code == 200
        assert "text/csv" in response.headers.get("content-type", "")
        
        content = response.text
        assert "Timestamp" in content
        assert "Action" in content
        print(f"✓ Exported audit CSV ({len(content)} bytes)")


class TestSettings:
    """Settings endpoint tests"""
    
    def test_get_settings(self, api_client):
        """Test getting settings"""
        response = api_client.get(f"{BASE_URL}/api/settings")
        assert response.status_code == 200
        data = response.json()
        
        assert "timezone" in data
        assert "subscription_amount" in data
        assert "grace_period_days" in data
        print(f"✓ Got settings: timezone={data['timezone']}")
    
    def test_update_settings(self, api_client):
        """Test updating settings"""
        # Get current settings
        current = api_client.get(f"{BASE_URL}/api/settings").json()
        
        # Update with new value
        new_settings = {**current, "grace_period_days": 10}
        response = api_client.put(f"{BASE_URL}/api/settings", json=new_settings)
        assert response.status_code == 200
        
        # Verify update
        updated = api_client.get(f"{BASE_URL}/api/settings").json()
        assert updated["grace_period_days"] == 10
        
        # Restore original
        api_client.put(f"{BASE_URL}/api/settings", json=current)
        print(f"✓ Settings updated and restored")


class TestWhatsAppMock:
    """WhatsApp mock endpoint tests"""
    
    def test_whatsapp_status(self, api_client):
        """Test getting WhatsApp status"""
        response = api_client.get(f"{BASE_URL}/api/whatsapp/status")
        assert response.status_code == 200
        data = response.json()
        
        assert "status" in data
        print(f"✓ WhatsApp status: {data['status']}")
    
    def test_whatsapp_qr(self, api_client):
        """Test getting QR code"""
        response = api_client.get(f"{BASE_URL}/api/whatsapp/qr")
        assert response.status_code == 200
        data = response.json()
        
        assert "qr" in data
        assert data["qr"].startswith("data:image")
        print(f"✓ Got QR code")
    
    def test_whatsapp_groups(self, api_client):
        """Test getting WhatsApp groups"""
        response = api_client.get(f"{BASE_URL}/api/whatsapp/groups")
        assert response.status_code == 200
        data = response.json()
        
        assert "groups" in data
        assert len(data["groups"]) == 3  # Mock has 3 groups
        print(f"✓ Got {len(data['groups'])} groups")
    
    def test_whatsapp_connect_disconnect(self, api_client):
        """Test connect and disconnect flow"""
        # Connect
        response = api_client.post(f"{BASE_URL}/api/whatsapp/connect")
        assert response.status_code == 200
        assert response.json()["status"] == "connected"
        
        # Disconnect
        response = api_client.post(f"{BASE_URL}/api/whatsapp/disconnect")
        assert response.status_code == 200
        assert response.json()["status"] == "disconnected"
        print(f"✓ WhatsApp connect/disconnect flow works")
    
    def test_whatsapp_select_group(self, api_client):
        """Test selecting a group"""
        # First connect
        api_client.post(f"{BASE_URL}/api/whatsapp/connect")
        
        # Select group
        response = api_client.post(f"{BASE_URL}/api/whatsapp/select-group", json={
            "group_id": "group1@g.us"
        })
        assert response.status_code == 200
        data = response.json()
        
        assert "group" in data
        assert data["group"]["id"] == "group1@g.us"
        
        # Cleanup
        api_client.post(f"{BASE_URL}/api/whatsapp/disconnect")
        print(f"✓ Selected group: {data['group']['name']}")
    
    def test_whatsapp_send_message(self, api_client):
        """Test sending a message (mock)"""
        response = api_client.post(f"{BASE_URL}/api/whatsapp/send-message", json={
            "message": "Test message from API"
        })
        assert response.status_code == 200
        data = response.json()
        
        assert "message" in data
        assert "sent" in data
        print(f"✓ Message sent (mock)")


class TestPublicEndpoints:
    """Public endpoints (no auth required)"""
    
    def test_public_insights(self):
        """Test public insights endpoint"""
        response = requests.get(f"{BASE_URL}/api/public/insights")
        assert response.status_code == 200
        data = response.json()
        
        assert "total_members" in data
        assert "total_messages" in data
        assert "today_messages" in data
        print(f"✓ Public insights: {data['total_members']} members, {data['total_messages']} messages")
    
    def test_public_leaderboard(self):
        """Test public leaderboard endpoint"""
        response = requests.get(f"{BASE_URL}/api/public/leaderboard")
        assert response.status_code == 200
        data = response.json()
        
        assert "leaderboard" in data
        assert len(data["leaderboard"]) <= 20  # Top 20 only
        print(f"✓ Public leaderboard: {len(data['leaderboard'])} entries")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
