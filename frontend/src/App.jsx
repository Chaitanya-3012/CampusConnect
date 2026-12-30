import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import {
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  GraduationCap,
  LoaderCircle,
  LogOut,
  Plus,
  Search,
  Users,
  X,
  Moon,
  Sun,
  Pencil,
  Trash2,
  UserRound,
} from "lucide-react";

const readRole = () => localStorage.getItem("campusconnect-role") || "student";
const readUser = () => localStorage.getItem("campusconnect-user") || "";
const errText = (error) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
const userRole = (user) => {
  const role = String(user?.role || "").toLowerCase();
  return role === "attendee" ? "student" : role;
};

function App() {
  const [role, setRole] = useState(readRole);
  const [activeUser, setActiveUser] = useState(readUser);
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [panel, setPanel] = useState("");
  const [editing, setEditing] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dark, setDark] = useState(
    localStorage.getItem("campusconnect-theme") === "dark",
  );

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setBusy(true);
    try {
      const [nextUsers, nextEvents, nextRegistrations] = await Promise.all([
        api("/api/users"),
        api("/api/events"),
        api("/api/registrations"),
      ]);
      setUsers(nextUsers);
      setEvents(nextEvents);
      setRegistrations(nextRegistrations);
      setError("");
      const wantedId = readUser();
      const current = nextUsers.find((u) => String(u.id) === wantedId);
      if (current && userRole(current) !== readRole()) {
        const matching = nextUsers.find((u) => userRole(u) === readRole());
        if (matching) {
          setActiveUser(String(matching.id));
          localStorage.setItem("campusconnect-user", String(matching.id));
        }
      } else if (
        !current &&
        nextUsers.some((u) => userRole(u) === readRole())
      ) {
        const first = nextUsers.find((u) => userRole(u) === readRole());
        setActiveUser(String(first.id));
        localStorage.setItem("campusconnect-user", String(first.id));
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 12000);
    const focus = () => load(true);
    window.addEventListener("focus", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [load]);
  useEffect(() => {
    localStorage.setItem("campusconnect-role", role);
  }, [role]);
  useEffect(() => {
    localStorage.setItem("campusconnect-theme", dark ? "dark" : "light");
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const active = users.find((u) => String(u.id) === String(activeUser));
  const visibleUsers = users.filter((u) => userRole(u) === role);
  const eventCounts = useMemo(
    () =>
      registrations.reduce((counts, item) => {
        const key = String(item.event_id);
        counts[key] = (counts[key] || 0) + 1;
        return counts;
      }, {}),
    [registrations],
  );
  const myRegistrationIds = new Set(
    registrations
      .filter((r) => String(r.user_id) === String(activeUser))
      .map((r) => String(r.event_id)),
  );
  const myRegistrations = registrations.filter(
    (r) => String(r.user_id) === String(activeUser),
  );
  const myEvents = events.filter(
    (e) => String(e.organizer_id) === String(activeUser),
  );
  const openCount = events.filter(
    (e) =>
      !closed(e.status) &&
      (Number(e.capacity) || 0) > (eventCounts[String(e.id)] || 0),
  ).length;
  const list = role === "organizer" ? myEvents : events;
  const filtered = list.filter((e) => {
    const isClosed =
      closed(e.status) ||
      (Number(e.capacity) || 0) <= (eventCounts[String(e.id)] || 0);
    return (
      (!query || e.title.toLowerCase().includes(query.toLowerCase())) &&
      (filter === "all" ||
        (filter === "open" && !isClosed) ||
        (filter === "closed" && isClosed))
    );
  });

  async function saveUser(email) {
    const created = await api("/api/users", {
      method: "POST",
      body: { email, role },
    });
    await load(true);
    setActiveUser(String(created[0]?.id ?? created.id));
    localStorage.setItem(
      "campusconnect-user",
      String(created[0]?.id ?? created.id),
    );
    setPanel("");
    setNotice(`${role === "student" ? "Student" : "Organizer"} profile ready.`);
  }
  async function register(event) {
    if (!activeUser) {
      setPanel("user");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api("/api/registrations", {
        method: "POST",
        body: { user_id: activeUser, event_id: event.id },
      });
      await load(true);
      setNotice("You're registered. See you there!");
    } catch (e) {
      setError(errText(e));
      await load(true);
    } finally {
      setSaving(false);
    }
  }
  async function deregister(registration) {
    if (
      !window.confirm("Deregister from this event? Your seat will be released.")
    )
      return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/registrations/${registration.id}`, { method: "DELETE" });
      await load(true);
      setNotice("Registration cancelled and seat released.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  }
  async function saveEvent(form) {
    if (!activeUser) {
      setError("Select an organizer profile before saving events.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: form.title.trim(),
        capacity: Number(form.capacity),
        status: form.status,
      };
      if (
        !payload.title ||
        !Number.isInteger(payload.capacity) ||
        payload.capacity < 0
      )
        throw new Error(
          "Enter an event title and a whole number capacity of zero or more.",
        );
      if (editing)
        await api(`/api/events/${editing.id}`, {
          method: "PATCH",
          body: { ...payload, organizer_id: activeUser },
        });
      else
        await api("/api/events", {
          method: "POST",
          body: { ...payload, organizer_id: activeUser },
        });
      await load(true);
      setPanel("");
      setEditing(null);
      setNotice(editing ? "Event updated." : "Event created.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  }
  async function setEventStatus(event, status) {
    setSaving(true);
    setError("");
    try {
      await api(`/api/events/${event.id}`, {
        method: "PATCH",
        body: { status, organizer_id: activeUser },
      });
      await load(true);
      setNotice(
        status === "closed" ? "Registrations closed." : "Event reopened.",
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  }
  async function deleteEvent(event) {
    if (!window.confirm(`Delete “${event.title}” and all its registrations?`))
      return;
    setSaving(true);
    setError("");
    try {
      await api(
        `/api/events/${event.id}?organizer_id=${encodeURIComponent(activeUser)}`,
        { method: "DELETE" },
      );
      await load(true);
      setSelectedEvent(null);
      setNotice("Event deleted.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setFilter("all");
    setQuery("");
    const match = users.find((u) => userRole(u) === nextRole);
    if (match) {
      setActiveUser(String(match.id));
      localStorage.setItem("campusconnect-user", String(match.id));
    } else {
      setActiveUser("");
      localStorage.removeItem("campusconnect-user");
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">
              <GraduationCap size={20} />
            </div>
            <div>
              <strong>CampusConnect</strong>
              <span>
                {role === "student" ? "Student Portal" : "Organizer Portal"}
              </span>
            </div>
          </div>
          <div className="top-controls">
            <nav className="role-switch" aria-label="Switch role">
              <button
                className={role === "student" ? "active" : ""}
                onClick={() => switchRole("student")}
              >
                Student
              </button>
              <button
                className={role === "organizer" ? "active" : ""}
                onClick={() => switchRole("organizer")}
              >
                Organizer
              </button>
            </nav>
            <label className="identity-select">
              <UserRound size={16} />
              <select
                aria-label="Current profile"
                value={activeUser}
                onChange={(e) => {
                  setActiveUser(e.target.value);
                  localStorage.setItem("campusconnect-user", e.target.value);
                }}
              >
                <option value="">Choose profile</option>
                {visibleUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.email}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
            <button
              className="icon-button"
              aria-label="Toggle theme"
              title="Toggle theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {error && (
          <div className="alert error-alert">
            <CircleAlert size={18} />
            <span>{error}</span>
            <button aria-label="Dismiss error" onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {notice && (
          <div className="toast">
            <Check size={17} />
            {notice}
            <button aria-label="Dismiss message" onClick={() => setNotice("")}>
              <X size={15} />
            </button>
          </div>
        )}
        <section className="hero">
          <div>
            <div className="eyebrow">CAMPUS LIFE, CONNECTED</div>
            <h1>
              {role === "student"
                ? "Discover Campus Events"
                : "Manage Your Events"}
            </h1>
            <p>
              {role === "student"
                ? "Find your next campus experience and keep all your registrations in one place."
                : "Create events, track registrations, and keep your campus community in the loop."}
            </p>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span>{role === "student" ? "Open events" : "Your events"}</span>
              <span className="stat-icon">
                <CalendarDays size={19} />
              </span>
            </div>
            <strong>
              {busy ? "—" : role === "student" ? openCount : myEvents.length}
            </strong>
            <span className="stat-foot">
              {role === "student"
                ? "Ready to explore"
                : "Created by your profile"}
            </span>
          </div>
        </section>

        {!active && (
          <section className="profile-prompt">
            <div className="prompt-icon">
              <UserRound size={22} />
            </div>
            <div>
              <h2>Select a {role} profile</h2>
              <p>
                This app has no sign-in. Choose an existing {role} record or
                create a profile using the users table.
              </p>
            </div>
            <button className="button primary" onClick={() => setPanel("user")}>
              <Plus size={16} /> Create profile
            </button>
          </section>
        )}

        {(active || role === "student") && (
          <>
            {role === "student" && (
              <div className="student-tabs">
                <button
                  className={filter !== "mine" ? "selected" : ""}
                  onClick={() => setFilter("all")}
                >
                  Browse events <span>{events.length}</span>
                </button>
                <button
                  className={filter === "mine" ? "selected" : ""}
                  onClick={() => setFilter("mine")}
                >
                  My registrations <span>{myRegistrations.length}</span>
                </button>
              </div>
            )}
            <section className="toolbar">
              <label className="searchbox">
                <Search size={17} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search events by title..."
                />
              </label>
              <div className="filter-pills">
                {["all", "open", "closed"].map((f) => (
                  <button
                    key={f}
                    className={filter === f ? "chosen" : ""}
                    onClick={() => setFilter(f)}
                  >
                    {f === "all"
                      ? "All events"
                      : f === "open"
                        ? "Open"
                        : "Full or closed"}
                  </button>
                ))}
              </div>
              {role === "organizer" && (
                <button
                  className="button primary create-button"
                  onClick={() => {
                    setEditing(null);
                    setPanel("event");
                  }}
                >
                  <Plus size={17} /> Create event
                </button>
              )}
            </section>
            <div className="results-line">
              <span>
                {filter === "mine"
                  ? `${myRegistrations.length} registration${myRegistrations.length === 1 ? "" : "s"}`
                  : `${filtered.length} event${filtered.length === 1 ? "" : "s"}`}
              </span>
              <span className="sync-label">
                {refreshing && <LoaderCircle size={13} className="spin" />}
                {refreshing ? "Syncing" : "Updates every 12 sec"}
              </span>
            </div>
            {busy ? (
              <div className="loading">
                <LoaderCircle className="spin" size={24} /> Loading campus
                events...
              </div>
            ) : filter === "mine" ? (
              <div className="event-grid">
                {myRegistrations.map((registration) => {
                  const event = events.find(
                    (e) => String(e.id) === String(registration.event_id),
                  );
                  return event ? (
                    <EventCard
                      key={registration.id}
                      event={event}
                      count={eventCounts[String(event.id)] || 0}
                      registered
                      onRegister={() => deregister(registration)}
                      actionLabel="Deregister"
                      disabled={saving}
                    />
                  ) : null;
                })}
              </div>
            ) : filtered.length ? (
              <div className="event-grid">
                {filtered.map((event) => {
                  const count = eventCounts[String(event.id)] || 0;
                  const registered = myRegistrationIds.has(String(event.id));
                  const unavailable =
                    closed(event.status) || count >= Number(event.capacity);
                  return (
                    <EventCard
                      key={event.id}
                      event={event}
                      count={count}
                      registered={registered}
                      onRegister={() =>
                        role === "student"
                          ? registered
                            ? deregister(
                                myRegistrations.find(
                                  (r) =>
                                    String(r.event_id) === String(event.id),
                                ),
                              )
                            : register(event)
                          : setSelectedEvent(event)
                      }
                      actionLabel={
                        role === "organizer"
                          ? "View students"
                          : !activeUser
                            ? "Choose profile"
                            : registered
                              ? "Deregister"
                              : unavailable
                                ? closed(event.status)
                                  ? "Closed"
                                  : "Full"
                                : "Register"
                      }
                      disabled={
                        saving ||
                        (role === "student" &&
                          ((!activeUser && unavailable) ||
                            (unavailable && !registered)))
                      }
                      organizer={role === "organizer"}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">
                  <CalendarDays size={23} />
                </div>
                <h2>
                  {role === "organizer"
                    ? "No events yet"
                    : query
                      ? "No events match your search"
                      : "No events to show"}
                </h2>
                <p>
                  {role === "organizer"
                    ? "Create your first event to start welcoming students."
                    : "Try another title or switch to a different view."}
                </p>
                {role === "organizer" && (
                  <button
                    className="button primary"
                    onClick={() => {
                      setEditing(null);
                      setPanel("event");
                    }}
                  >
                    <Plus size={16} /> Create event
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {panel === "event" && (
        <EventDialog
          event={editing}
          saving={saving}
          onClose={() => {
            setPanel("");
            setEditing(null);
          }}
          onSave={saveEvent}
        />
      )}
      {panel === "user" && (
        <UserDialog
          role={role}
          saving={saving}
          onClose={() => setPanel("")}
          onSave={saveUser}
        />
      )}
      {selectedEvent && (
        <ApplicantsDialog
          event={selectedEvent}
          registrations={registrations.filter(
            (r) => String(r.event_id) === String(selectedEvent.id),
          )}
          users={users}
          onClose={() => setSelectedEvent(null)}
          onEdit={() => {
            setEditing(selectedEvent);
            setSelectedEvent(null);
            setPanel("event");
          }}
          onDelete={() => deleteEvent(selectedEvent)}
          onStatus={(status) => setEventStatus(selectedEvent, status)}
          saving={saving}
        />
      )}
      <footer className="footer">
        <span>CampusConnect</span>
        <span>Campus events, all in one place.</span>
      </footer>
    </div>
  );
}

function closed(status) {
  return ["closed", "cancelled", "canceled"].includes(
    String(status || "").toLowerCase(),
  );
}

function EventCard({
  event,
  count,
  registered,
  onRegister,
  actionLabel,
  disabled,
  organizer = false,
}) {
  const capacity = Number(event.capacity) || 0;
  const remaining = Math.max(0, capacity - count);
  const full = remaining === 0;
  return (
    <article className="event-card">
      <div className="event-card-head">
        <span
          className={`status-badge ${closed(event.status) ? "muted" : full ? "warning" : "success"}`}
        >
          {closed(event.status) ? "Closed" : full ? "Full" : "Open"}
        </span>
        <span className="seats-label">
          {closed(event.status)
            ? "Not accepting registrations"
            : `${remaining} seat${remaining === 1 ? "" : "s"} left`}
        </span>
      </div>
      <h2>{event.title}</h2>
      <div className="event-meta">
        <span>
          <Users size={15} />
          {count} registered
        </span>
        <span>
          <Clock3 size={15} />
          {capacity} total seats
        </span>
      </div>
      <div className="capacity-track">
        <span
          style={{
            width: `${capacity ? Math.min(100, (count / capacity) * 100) : 100}%`,
          }}
        />
      </div>
      <div className="card-bottom">
        <span className={registered ? "registered-note" : "card-note"}>
          {registered ? (
            <>
              <Check size={15} /> You're registered
            </>
          ) : organizer ? (
            `Event ID ${String(event.id).slice(0, 8)}`
          ) : (
            "Join your campus community"
          )}
        </span>
        <button
          className={`button ${registered && !organizer ? "secondary" : "primary"}`}
          disabled={disabled}
          onClick={onRegister}
        >
          {organizer ? (
            <Users size={15} />
          ) : registered ? (
            <LogOut size={15} />
          ) : null}
          {actionLabel}
        </button>
      </div>
    </article>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function EventDialog({ event, saving, onClose, onSave }) {
  const [title, setTitle] = useState(event?.title || "");
  const [capacity, setCapacity] = useState(event?.capacity ?? "");
  const [status, setStatus] = useState(event?.status || "open");
  return (
    <Modal title={event ? "Edit event" : "Create an event"} onClose={onClose}>
      <p className="modal-copy">
        Set a clear title and the number of seats available to students.
      </p>
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ title, capacity, status });
        }}
      >
        <label>
          Event title
          <input
            required
            maxLength="160"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Student innovation meetup"
          />
        </label>
        <label>
          Seat capacity
          <input
            required
            type="number"
            min="0"
            step="1"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="How many students can attend?"
          />
        </label>
        <label>
          Registration status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={saving}>
            {saving ? <LoaderCircle size={16} className="spin" /> : null}
            {event ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function UserDialog({ role, saving, onClose, onSave }) {
  const [email, setEmail] = useState("");
  return (
    <Modal title={`Create ${role} profile`} onClose={onClose}>
      <p className="modal-copy">
        This app has no sign-in. The email identifies this profile in the
        existing users table.
      </p>
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(email.trim());
        }}
      >
        <label>
          Email address
          <input
            required
            type="email"
            maxLength="254"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@campus.edu"
          />
        </label>
        <div className="form-hint">
          Profile role: <strong>{role}</strong>
        </div>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={saving}>
            {saving ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <Plus size={16} />
            )}
            Create profile
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ApplicantsDialog({
  event,
  registrations,
  users,
  onClose,
  onEdit,
  onDelete,
  onStatus,
  saving,
}) {
  const roster = registrations.map((r) => ({
    ...r,
    user: users.find((u) => String(u.id) === String(r.user_id)),
  }));
  return (
    <Modal title="Event registrations" onClose={onClose} wide>
      <div className="applicant-event">
        <div>
          <span className="eyebrow">EVENT</span>
          <h3>{event.title}</h3>
        </div>
        <div className="applicant-count">
          <strong>{registrations.length}</strong>
          <span>registered</span>
        </div>
      </div>
      <div className="roster-head">
        <h3>Registered students</h3>
        <span>
          {registrations.length} applicant
          {registrations.length === 1 ? "" : "s"}
        </span>
      </div>
      {roster.length ? (
        <div className="roster">
          {roster.map((r) => (
            <div className="roster-row" key={r.id}>
              <div className="avatar">
                {(r.user?.email || "?").slice(0, 1).toUpperCase()}
              </div>
              <div className="roster-person">
                <strong>{r.user?.email || "User details unavailable"}</strong>
                <span>Student</span>
              </div>
              <span className="roster-date">Registered</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="roster-empty">
          <Users size={21} />
          <span>No students have registered yet.</span>
        </div>
      )}
      <div className="modal-actions organizer-actions">
        <button
          className="button danger-outline"
          disabled={saving}
          onClick={onDelete}
        >
          <Trash2 size={15} />
          Delete event
        </button>
        <button
          className="button secondary"
          disabled={saving}
          onClick={() => onStatus(closed(event.status) ? "open" : "closed")}
        >
          {closed(event.status)
            ? "Reopen registrations"
            : "Close registrations"}
        </button>
        <button className="button primary" disabled={saving} onClick={onEdit}>
          <Pencil size={15} />
          Edit event
        </button>
      </div>
    </Modal>
  );
}

export default App;
