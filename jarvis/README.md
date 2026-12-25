# Jarvis

Jarvis is a local macOS voice assistant. Say **Hey Jarvis** to start a conversation. OpenWakeWord detects the wake phrase, Whisper transcribes commands, Ollama runs Qwen3 for conversational answers, and macOS speaks the replies.

Jarvis can open Claude and VS Code, open websites and switch Safari tabs, and read or create Apple Calendar events. When a proposed meeting overlaps another event, Jarvis names the conflict and waits for approval or a different time.

## Setup

Use macOS 14 or later, Python 3.11 or 3.12, and a running installation of Ollama. From this directory, run:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
ollama pull qwen3:8b
.venv/bin/python jarvis_local.py --qwen-test "Explain Java interfaces in two sentences."
.venv/bin/python jarvis_local.py --command-seconds 8
```

The first voice run downloads the speech and wake-word models. Allow microphone access when prompted. To choose a macOS voice, list installed voices with `say -v '?'` and pass the name with `--voice`. Stop Jarvis with Control-C.

Try “Open VS Code,” “Open GitHub,” or “What tab am I on?” macOS may ask for permission to control Safari on the first browser command.

## Apple Calendar

Install the Xcode Command Line Tools with `xcode-select --install` if needed. Build the EventKit helper and check read access:

```bash
xcrun swiftc -parse-as-library jarvis_calendar.swift \
  -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist \
  -Xlinker CalendarInfo.plist -o jarvis-calendar
.venv/bin/python jarvis_local.py --calendar-test "$(date +%F)"
```

Grant full Calendar access in **System Settings → Privacy & Security → Calendars** if prompted. The check prints the day's event titles. In voice mode, try “What’s on my calendar tomorrow?” and follow up with “What times and where?” For a test meeting, say “Add a meeting to my calendar” and provide the title, date, start time, and duration or end time.
