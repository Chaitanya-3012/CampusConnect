import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client

load_dotenv()

app = Flask(__name__)

supabase_url = os.environ.get("SUPABASE_URL")
# Writes (event create/edit/delete, registrations) must bypass row-level
# security, so prefer a server-only secret/service-role key. The publishable
# key is kept as a read-only fallback for local setups that only read data.
supabase_key = (
    os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    or os.environ.get("SUPABASE_SECRET_KEY")
    or os.environ.get("SUPABASE_PUBLISHABLE_KEY")
)
if not supabase_url or not supabase_key:
    raise RuntimeError(
        "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in the environment or .env file."
    )

supabase: Client = create_client(supabase_url, supabase_key)

# These are the tables and columns shown in the supplied database schema.
TABLE_FIELDS = {
    "users": {"id", "email", "role"},
    "events": {"id", "organizer_id", "title", "capacity", "status"},
    "registrations": {"id", "user_id", "event_id", "created_at"},
}


@app.after_request
def add_cors_headers(response):
    """Allow browser clients from any origin to call this API."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, PUT, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Max-Age"] = "86400"
    return response


@app.route("/", methods=["GET", "OPTIONS"])
def index():
    if request.method == "OPTIONS":
        return "", 204
    return jsonify(
        {
            "message": "Events API is running",
            "endpoints": [
                "/api/users",
                "/api/events",
                "/api/registrations",
            ],
        }
    )


def api_error(error, status=400):
    message = getattr(error, "message", str(error))
    return jsonify({"error": message}), status


def clean_payload(table, payload, partial=False):
    if not isinstance(payload, dict):
        return None, "Request body must be a JSON object."

    unknown = set(payload) - TABLE_FIELDS[table]
    if unknown:
        return None, f"Unknown field(s) for {table}: {', '.join(sorted(unknown))}."

    # IDs and created_at are normally database-generated; callers may provide
    # them when importing or intentionally setting a record.
    if table == "registrations" and not partial:
        missing = {"user_id", "event_id"} - set(payload)
        if missing:
            return None, f"Missing required field(s): {', '.join(sorted(missing))}."
    if table == "events" and not partial and "title" not in payload:
        return None, "Missing required field: title."
    if table == "users" and not partial and "email" not in payload:
        return None, "Missing required field: email."
    return payload, None


def register_table_routes(table):
    collection_path = f"/api/{table}"

    def list_records():
        if request.method == "OPTIONS":
            return "", 204
        try:
            response = supabase.table(table).select("*").execute()
            return jsonify(response.data)
        except APIError as error:
            return api_error(error, 500)

    def create_record():
        payload, message = clean_payload(table, request.get_json(silent=True))
        if message:
            return jsonify({"error": message}), 400
        try:
            if table == "registrations":
                result = supabase.rpc(
                    "register_for_event",
                    {"p_user_id": payload["user_id"], "p_event_id": payload["event_id"]},
                ).execute()
                outcome = result.data
                if isinstance(outcome, list):
                    outcome = outcome[0] if outcome else {}
                if not outcome or not outcome.get("ok"):
                    code = (outcome or {}).get("code", "registration_failed")
                    statuses = {"duplicate": 409, "full": 409, "closed": 409, "not_found": 404}
                    return jsonify({"error": (outcome or {}).get("message", "Registration failed."), "code": code}), statuses.get(code, 400)
                return jsonify(outcome.get("registration")), 201
            response = supabase.table(table).insert(payload).select("*").execute()
            return jsonify(response.data), 201
        except APIError as error:
            return api_error(error, 400)

    def get_record(record_id):
        if request.method == "OPTIONS":
            return "", 204
        try:
            response = (
                supabase.table(table).select("*").eq("id", record_id).execute()
            )
            if not response.data:
                return jsonify({"error": f"{table[:-1] if table.endswith('s') else table} not found."}), 404
            return jsonify(response.data[0])
        except APIError as error:
            return api_error(error, 400)

    def update_record(record_id):
        payload, message = clean_payload(
            table, request.get_json(silent=True), partial=True
        )
        if message:
            return jsonify({"error": message}), 400
        if not payload:
            return jsonify({"error": "Provide at least one field to update."}), 400
        if table == "registrations":
            return jsonify({"error": "Registrations cannot be edited. Deregister and register again instead."}), 405
        try:
            if table == "events":
                organizer_id = payload.pop("organizer_id", None)
                if not organizer_id:
                    return jsonify(
                        {"error": "organizer_id is required to update an event."}
                    ), 400
                if not payload:
                    return jsonify({"error": "Provide at least one field to update."}), 400
                result = supabase.rpc(
                    "update_event_safely",
                    {"p_event_id": record_id, "p_organizer_id": organizer_id,
                     "p_title": payload.get("title"),
                     "p_capacity": payload.get("capacity"), "p_status": payload.get("status")},
                ).execute()
                outcome = result.data
                if isinstance(outcome, list):
                    outcome = outcome[0] if outcome else {}
                if not outcome or not outcome.get("ok"):
                    code = (outcome or {}).get("code", "update_failed")
                    statuses = {
                        "capacity_below_applicants": 409,
                        "not_found": 404,
                        "forbidden": 403,
                    }
                    return jsonify({"error": (outcome or {}).get("message", "Event update failed."), "code": code}), statuses.get(code, 400)
                return jsonify(outcome.get("event"))
            response = (
                supabase.table(table)
                .update(payload)
                .eq("id", record_id)
                .execute()
            )
            if not response.data:
                return jsonify({"error": "Record not found."}), 404
            return jsonify(response.data[0])
        except APIError as error:
            return api_error(error, 400)

    def delete_record(record_id):
        try:
            if table == "registrations":
                existing = supabase.table("registrations").select("user_id,event_id").eq("id", record_id).limit(1).execute()
                if not existing.data:
                    return jsonify({"error": "Registration not found."}), 404
                item = existing.data[0]
                result = supabase.rpc(
                    "deregister_from_event",
                    {"p_user_id": item["user_id"], "p_event_id": item["event_id"]},
                ).execute()
                outcome = result.data
                if isinstance(outcome, list):
                    outcome = outcome[0] if outcome else {}
                if not outcome or not outcome.get("ok"):
                    return jsonify({"error": (outcome or {}).get("message", "Deregistration failed.")}), 400
                return jsonify({"deleted": {"id": record_id, **item}})
            if table == "events":
                body = request.get_json(silent=True)
                organizer_id = request.args.get("organizer_id") or (
                    body.get("organizer_id") if isinstance(body, dict) else None
                )
                if not organizer_id:
                    return jsonify(
                        {"error": "organizer_id is required to delete an event."}
                    ), 400
                result = supabase.rpc(
                    "delete_event_safely",
                    {"p_event_id": record_id, "p_organizer_id": organizer_id},
                ).execute()
                outcome = result.data
                if isinstance(outcome, list):
                    outcome = outcome[0] if outcome else {}
                if not outcome or not outcome.get("ok"):
                    code = (outcome or {}).get("code", "delete_failed")
                    statuses = {"not_found": 404, "forbidden": 403}
                    return (
                        jsonify(
                            {
                                "error": (outcome or {}).get(
                                    "message", "Event deletion failed."
                                ),
                                "code": code,
                            }
                        ),
                        statuses.get(code, 400),
                    )
                return jsonify({"deleted": outcome.get("event")})
            response = (
                supabase.table(table)
                .delete()
                .eq("id", record_id)
                .execute()
            )
            if not response.data:
                return jsonify({"error": "Record not found."}), 404
            return jsonify({"deleted": response.data[0]})
        except APIError as error:
            return api_error(error, 400)

    endpoint = table
    app.add_url_rule(
        collection_path,
        endpoint=f"{endpoint}_list",
        view_func=list_records,
        methods=["GET", "OPTIONS"],
    )
    app.add_url_rule(
        collection_path,
        endpoint=f"{endpoint}_create",
        view_func=create_record,
        methods=["POST"],
    )
    app.add_url_rule(
        f"{collection_path}/<string:record_id>",
        endpoint=f"{endpoint}_get",
        view_func=get_record,
        methods=["GET", "OPTIONS"],
    )
    app.add_url_rule(
        f"{collection_path}/<string:record_id>",
        endpoint=f"{endpoint}_update_patch",
        view_func=update_record,
        methods=["PATCH"],
    )
    app.add_url_rule(
        f"{collection_path}/<string:record_id>",
        endpoint=f"{endpoint}_update_put",
        view_func=update_record,
        methods=["PUT"],
    )
    app.add_url_rule(
        f"{collection_path}/<string:record_id>",
        endpoint=f"{endpoint}_delete",
        view_func=delete_record,
        methods=["DELETE"],
    )


for table_name in TABLE_FIELDS:
    register_table_routes(table_name)


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
