"""Calendar requests and validated EventKit operations for Jarvis."""

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
import json
from pathlib import Path
import re
import subprocess

APPROVE = {"yes", "yes save it", "save it anyway", "save it despite the conflict",
           "yes save it anyway", "approve the overlap"}
CANCEL = {"no", "no thanks", "cancel", "never mind", "don't save it", "stop"}
FIELDS = {"kind", "day", "title", "start", "end", "duration", "location", "details", "question"}
SCHEMA = {
    "type": "object",
    "properties": {
        "kind": {"enum": ["list", "create", "clarify", "cancel"]},
        "day": {"type": ["string", "null"]},
        "title": {"type": ["string", "null"]},
        "start": {"type": ["string", "null"]},
        "end": {"type": ["string", "null"]},
        "duration": {"type": ["integer", "null"]},
        "location": {"type": ["string", "null"]},
        "details": {"type": "boolean"},
        "question": {"type": ["string", "null"]},
    },
    "required": sorted(FIELDS),
    "additionalProperties": False,
}


def is_calendar_request(text):
    value = text.casefold()
    return bool(re.search(
        r"\b(?:my (?:apple )?calendar|my schedule|my calendar events|"
        r"what(?:'s| is| do i have) (?:already )?(?:on |scheduled|planned)|"
        r"(?:add|create|schedule|book) (?:a |an |the )?(?:meeting|appointment|calendar event)|"
        r"(?:show|list|check) (?:my |today's |tomorrow's )?(?:calendar|events|schedule))\b",
        value,
    ))


def read_day(value):
    return date.fromisoformat(value) if value and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) else None


def read_time(value):
    return time.fromisoformat(value) if value and re.fullmatch(r"\d{2}:\d{2}", value) else None


def event_range(draft):
    day = read_day(draft.get("day"))
    start = read_time(draft.get("start"))
    if day is None or start is None:
        raise ValueError("What day and start time should I use?")
    starts = datetime.combine(day, start)
    end = read_time(draft.get("end"))
    duration = draft.get("duration")
    if end is not None:
        ends = datetime.combine(day, end)
    elif type(duration) is int and 0 < duration <= 1440:
        ends = starts + timedelta(minutes=duration)
    else:
        raise ValueError("How long is the meeting, or when should it end?")
    if ends <= starts:
        raise ValueError("The end time needs to be after the start time. What end time should I use?")
    for stamp in (starts, ends):
        if datetime.fromtimestamp(stamp.timestamp()) != stamp:
            raise ValueError("That local time doesn't exist. What time should I use?")
    return starts.timestamp(), ends.timestamp()


def day_range(day):
    return (datetime.combine(day, time()).timestamp(),
            datetime.combine(day + timedelta(days=1), time()).timestamp())


def event_summary(events, details=False):
    names = []
    for event in events[:8]:
        text = " ".join(event["title"].split())[:120]
        if details:
            if event["allDay"]:
                text += ", all day"
            else:
                starts = datetime.fromtimestamp(event["start"]).strftime("%I:%M %p").lstrip("0")
                ends = datetime.fromtimestamp(event["end"]).strftime("%I:%M %p").lstrip("0")
                text += f", {starts} to {ends}"
            if event.get("location"):
                text += f", at {event['location'][:100]}"
        names.append(text)
    if len(events) > 8:
        names.append(f"and {len(events) - 8} more")
    return "; ".join(names)


def eventkit(payload):
    bridge = Path(__file__).with_name("jarvis-calendar")
    if not bridge.is_file():
        return {"status": "error", "error": "The Calendar helper needs to be built. See Calendar_Setup."}
    try:
        result = subprocess.run([str(bridge)], input=json.dumps(payload), text=True,
                                capture_output=True, timeout=90, check=True)
        return json.loads(result.stdout)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"Calendar helper error: {error}", flush=True)
        return {"status": "error", "error": "I couldn't reach Apple Calendar. Check Terminal."}


def parse_request(text, history, ollama):
    now = datetime.now().astimezone()
    prompt = (
        "Extract a personal calendar request, without executing or claiming actions. "
        f"Mac local date and time: {now.isoformat(timespec='minutes')}, {now:%A}. "
        "Resolve relative dates to YYYY-MM-DD and times to HH:MM (24-hour). "
        "Return null for any field not stated, unless it is unambiguously supplied by "
        "the recent conversation. Do not invent a time, duration, or title. Ask for "
        "missing details with kind clarify, retaining known fields. Lists can default "
        "to today when no day is requested. When the user asks further about times "
        "or locations use list with details true and the prior requested date. "
        "For a meeting, return kind create when you have a title, day, start, and end "
        "or duration in minutes. Use kind cancel for a cancellation of the pending "
        "conversation only. Never edit or delete existing meetings."
    )
    raw, _ = ollama(prompt, text, history, response_format=SCHEMA)
    parsed = json.loads(raw)
    if not isinstance(parsed, dict) or set(parsed) != FIELDS:
        raise ValueError("Unexpected calendar response.")
    if parsed["kind"] not in ("list", "create", "clarify", "cancel"):
        raise ValueError("Unexpected calendar intent.")
    for key in ("day", "title", "start", "end", "location", "question"):
        if parsed[key] is not None and not isinstance(parsed[key], str):
            raise ValueError("Unexpected calendar field.")
    if parsed["duration"] is not None and type(parsed["duration"]) is not int:
        raise ValueError("Unexpected duration.")
    if type(parsed["details"]) is not bool:
        raise ValueError("Unexpected details flag.")
    return parsed


@dataclass
class CalendarSession:
    active: bool = False
    pending: dict | None = None
    wants_write: bool = False
    draft: dict = field(default_factory=dict)

    def reset(self):
        self.active = False
        self.pending = None
        self.wants_write = False
        self.draft.clear()

    def handle(self, text, phrase, history, ollama, bridge=eventkit):
        # Exact spoken approval only, and only for the previously stated conflict.
        if self.pending and phrase in APPROVE:
            operation = self.pending
            return self.save(operation, bridge)
        if self.active and phrase in CANCEL:
            self.reset()
            return False, "Okay."
        self.pending = None
        self.active = True
        if re.match(r"^(?:(?:please|(?:can|could|would) you(?: please)?) )?"
                    r"(?:add|create|schedule|book)\b", phrase):
            self.wants_write = True
        if re.search(r"\b(?:don't|do not|no need to) (?:save|add|schedule|create|book)\b", phrase):
            self.reset()
            return False, "Okay, I won't save an event."
        parsed = parse_request(text, history, ollama)
        kind = parsed["kind"]
        if kind == "cancel":
            self.reset()
            return False, "Okay."
        if kind == "list":
            self.draft.clear()
            self.wants_write = False
            day = read_day(parsed["day"]) or date.today()
            first, last = day_range(day)
            result = bridge({"op": "list", "start": first, "end": last})
            if result["status"] != "listed":
                return True, result.get("error", "I couldn't read Apple Calendar.")
            label = day.strftime("%A, %B ") + str(day.day)
            events = result["events"]
            return True, (f"On {label}: {event_summary(events, parsed['details'])}."
                          if events else f"You have no events on {label}.")
        for key in ("day", "title", "start", "end", "duration", "location"):
            if parsed[key] is not None:
                self.draft[key] = parsed[key]
        # A corrected duration supersedes a previous end time and vice versa.
        if parsed["duration"] is not None and parsed["end"] is None:
            self.draft.pop("end", None)
        if kind == "clarify":
            return True, parsed["question"] or "What details should I use for the meeting?"
        if not self.wants_write:
            return True, "Please say add a meeting if you'd like me to create an event."
        title = (self.draft.get("title") or "").strip()
        if not title or len(title) > 160:
            return True, "What should I call the meeting?"
        try:
            first, last = event_range(self.draft)
        except ValueError as error:
            return True, str(error) if str(error).endswith("?") else "What day and time should I use?"
        operation = {"op": "save", "start": first, "end": last, "title": title,
                     "location": self.draft.get("location")}
        return self.save(operation, bridge)

    def save(self, operation, bridge):
        result = bridge(operation)
        if result["status"] == "conflict":
            self.pending = {**operation, "approvedConflicts": [
                event["key"] for event in result["events"]
            ]}
            return True, (f"That overlaps with {event_summary(result['events'])}. "
                          "Would you like a different time, or should I save it anyway?")
        if result["status"] == "saved":
            self.reset()
            return True, f"Added {operation['title']} to Apple Calendar."
        return True, result.get("error", "I couldn't save the meeting.")
