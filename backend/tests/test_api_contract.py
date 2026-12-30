import importlib.util
import pathlib
import unittest
from types import SimpleNamespace


APP_PATH = pathlib.Path(__file__).resolve().parents[1] / "app.py"
spec = importlib.util.spec_from_file_location("campusconnect_backend_app", APP_PATH)
app_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app_module)


class FakeQuery:
    def __init__(self, data):
        self.data = data

    def select(self, *_args):
        return self

    def eq(self, *_args):
        return self

    def limit(self, *_args):
        return self

    def execute(self):
        return SimpleNamespace(data=self.data)


class FakeSupabase:
    def __init__(self, rpc_results=None):
        self.rpc_results = rpc_results or {}
        self.calls = []

    def rpc(self, name, params):
        self.calls.append((name, params))
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=self.rpc_results[name]))

    def table(self, name):
        if name == "registrations":
            return FakeQuery([{"user_id": "student-1", "event_id": "event-1"}])
        raise AssertionError(f"Unexpected table query: {name}")


class ApiContractTests(unittest.TestCase):
    def setUp(self):
        self.client = app_module.app.test_client()
        self.db = FakeSupabase({
            "register_for_event": {"ok": True, "registration": {"id": "registration-1", "user_id": "student-1", "event_id": "event-1"}},
            "deregister_from_event": {"ok": True},
            "update_event_safely": {"ok": True, "event": {"id": "event-1", "capacity": 24}},
            "delete_event_safely": {"ok": True, "event": {"id": "event-1"}},
        })
        self.original_db = app_module.supabase
        app_module.supabase = self.db

    def tearDown(self):
        app_module.supabase = self.original_db

    def test_student_registration_uses_atomic_rpc(self):
        response = self.client.post("/api/registrations", json={"user_id": "student-1", "event_id": "event-1"})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.db.calls[0][0], "register_for_event")

    def test_duplicate_and_full_registration_return_conflict(self):
        self.db.rpc_results["register_for_event"] = {"ok": False, "code": "duplicate", "message": "Already registered."}
        response = self.client.post("/api/registrations", json={"user_id": "student-1", "event_id": "event-1"})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json["code"], "duplicate")

    def test_event_capacity_update_uses_atomic_rpc(self):
        response = self.client.patch(
            "/api/events/event-1",
            json={"capacity": 24, "organizer_id": "organizer-1"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.db.calls[0][0], "update_event_safely")
        self.assertEqual(
            self.db.calls[0][1],
            {
                "p_event_id": "event-1",
                "p_organizer_id": "organizer-1",
                "p_title": None,
                "p_capacity": 24,
                "p_status": None,
            },
        )

    def test_event_update_requires_organizer_id(self):
        response = self.client.patch("/api/events/event-1", json={"capacity": 24})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.db.calls, [])

    def test_event_update_by_another_organizer_is_forbidden(self):
        self.db.rpc_results["update_event_safely"] = {
            "ok": False,
            "code": "forbidden",
            "message": "Only the organizer who created this event can edit it.",
        }
        response = self.client.patch(
            "/api/events/event-1",
            json={"capacity": 24, "organizer_id": "organizer-2"},
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json["code"], "forbidden")

    def test_registration_edit_is_rejected(self):
        response = self.client.patch("/api/registrations/registration-1", json={"event_id": "event-2"})
        self.assertEqual(response.status_code, 405)

    def test_deregister_uses_atomic_rpc(self):
        response = self.client.delete("/api/registrations/registration-1")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.db.calls[0][0], "deregister_from_event")

    def test_event_delete_uses_atomic_rpc(self):
        response = self.client.delete(
            "/api/events/event-1?organizer_id=organizer-1"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.db.calls[0][0], "delete_event_safely")
        self.assertEqual(
            self.db.calls[0][1],
            {"p_event_id": "event-1", "p_organizer_id": "organizer-1"},
        )

    def test_event_delete_requires_organizer_id(self):
        response = self.client.delete("/api/events/event-1")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.db.calls, [])

    def test_event_delete_by_another_organizer_is_forbidden(self):
        self.db.rpc_results["delete_event_safely"] = {
            "ok": False,
            "code": "forbidden",
            "message": "Only the organizer who created this event can delete it.",
        }
        response = self.client.delete(
            "/api/events/event-1?organizer_id=organizer-2"
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json["code"], "forbidden")

    def test_cors_preflight_allows_frontend_patch_requests(self):
        response = self.client.options(
            "/api/events/event-1",
            headers={
                "Origin": "https://campusconnect.vercel.app",
                "Access-Control-Request-Method": "PATCH",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        self.assertEqual(response.status_code, 204)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "*")
        self.assertIn("PATCH", response.headers["Access-Control-Allow-Methods"])
        self.assertIn("Content-Type", response.headers["Access-Control-Allow-Headers"])


if __name__ == "__main__":
    unittest.main()
