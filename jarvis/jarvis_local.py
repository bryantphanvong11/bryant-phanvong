"""Hands-free Mac app launcher with local wake detection and transcription."""

import argparse
from collections import deque
from math import gcd
import json
import re
import subprocess
import sys
import time
from urllib import request

from jarvis_calendar import CalendarSession, day_range, event_summary, eventkit, is_calendar_request, read_day

RATE = 16000
GREETING = "Hi sir, what can I do for you today?"
FOLLOW_UP = "Is there anything else?"
FRAMES_PER_SECOND = 50
DEFAULT_PAUSE_SECONDS = 0.65
OLLAMA_CHAT_URL = "http://127.0.0.1:11434/api/chat"
MODEL = "qwen3:8b"
MODEL_APPS = {"open_claude": "Claude", "open_vscode": "Visual Studio Code"}
ACTION_SCHEMA = {
    "type": "object",
    "properties": {"action": {"enum": ["no_action", *MODEL_APPS]}},
    "required": ["action"],
    "additionalProperties": False,
}
ANSWER_PROMPT = (
    "You are Jarvis, a spoken assistant. Answer the user's latest question "
    "directly in one to three short sentences. Sound calm, precise, and friendly. "
    "Use prior turns for context. Ask a short clarifying question when necessary. "
    "Avoid greetings, repeated offers of help, and canned acknowledgements. "
    "You cannot take actions in this conversation mode. If asked to do "
    "something unavailable such as editing a calendar or browsing, say so. "
    "Use plain text without JSON, Markdown, or action labels."
)
ACTION_PROMPT = (
    "Classify the user's explicit app launch request. Return open_claude for "
    "the Claude desktop app, open_vscode for Visual Studio Code, or no_action "
    "if the request is unclear. Return only a JSON object with an action field."
)
DONE = {"no", "no thanks", "no thank you", "nothing else", "that's all",
        "that is all", "all done", "stop", "nope", "bye", "goodbye",
        "thanks that's all", "thank you that's all"}
APPS = {
    "open claude": "Claude",
    "open vs code": "Visual Studio Code",
    "open vscode": "Visual Studio Code",
    "open visual studio code": "Visual Studio Code",
}


def normalized(transcript):
    words = re.sub(r"[^a-z0-9' ]+", " ", transcript.casefold().replace("’", "'"))
    return " ".join(words.split()).removeprefix("hey jarvis ")


def app_for(transcript):
    if transcript.lstrip().startswith(('"', "“", "'", "‘", "`")):
        return None
    command = normalized(transcript)
    match = re.fullmatch(
        r"(?:(?:please|(?:can|could|would) you(?: please)?) )?"
        r"(?:open(?: up)?|launch|bring up) (claude|vs code|vscode|visual studio code)"
        r"(?: (?:for me(?: please)?|please))?",
        command,
    )
    return APPS.get(f"open {match[1]}") if match else None


SAFARI_COMMANDS = {
    "open safari": "show",
    "show safari": "show",
    "bring up safari": "show",
    "open a new tab": "new",
    "open new tab": "new",
    "new tab": "new",
    "next tab": "next",
    "switch to the next tab": "next",
    "previous tab": "previous",
    "switch to the previous tab": "previous",
    "what tab am i on": "title",
    "what page am i on": "title",
    "what's the current tab": "title",
}
TAB_NUMBERS = {word: index for index, word in enumerate(
    ("one", "two", "three", "four", "five", "six", "seven", "eight", "nine"), 1
)}
SITES = {"github": "github.com", "youtube": "youtube.com"}

SAFARI_SCRIPT = """
on run argv
    set operation to item 1 of argv
    set argumentValue to item 2 of argv
    tell application id "com.apple.Safari"
        if operation is "new" or operation is "site" then
            set targetURL to "about:blank"
            if operation is "site" then set targetURL to argumentValue
            if (count of windows) is 0 then
                make new document with properties {URL:targetURL}
            else
                tell front window
                    set newTab to (make new tab at end of tabs with properties {URL:targetURL})
                    set current tab to newTab
                end tell
            end if
            activate
            return "ok"
        end if
        if (count of windows) is 0 then return "no_window"
        set activeWindow to front window
        if operation is "title" then
            set pageTitle to name of current tab of activeWindow
            if pageTitle is missing value then return "no_title"
            return "title:" & pageTitle
        end if
        set tabCount to count of tabs of activeWindow
        set tabIndex to index of current tab of activeWindow
        if operation is "next" then
            set tabIndex to (tabIndex mod tabCount) + 1
        else if operation is "previous" then
            set tabIndex to ((tabIndex + tabCount - 2) mod tabCount) + 1
        else
            set tabIndex to argumentValue as integer
        end if
        if tabIndex > tabCount or tabIndex < 1 then return "out_of_range"
        set current tab of activeWindow to tab tabIndex of activeWindow
        activate
        return "ok"
    end tell
end run
"""


def safari_intent(transcript):
    if transcript.lstrip().startswith(('"', "“", "'", "‘", "`")):
        return None
    phrase = normalized(transcript)
    if phrase in SAFARI_COMMANDS:
        return SAFARI_COMMANDS[phrase], ""

    tab = re.fullmatch(r"(?:switch to |go to )?tab ([1-9][0-9]?|[a-z]+)", phrase)
    if tab:
        name = tab[1]
        index = int(name) if name.isdigit() else TAB_NUMBERS.get(name)
        if index is not None:
            return "number", str(index)

    # Accept a named site or a bare hostname. Commands never become script code.
    site = re.fullmatch(r"(?:open|go to) ([a-z0-9. -]+?)[.!?]?",
                        transcript.strip().casefold().removeprefix("hey jarvis "))
    if site:
        name = site[1].strip()
        host = SITES.get(name, name.replace(" dot ", "."))
        if re.fullmatch(
            r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", host
        ):
            return "site", host
    return None


def run_safari(operation, value):
    if operation == "show":
        result = subprocess.run(["/usr/bin/open", "-a", "Safari"], check=False)
        return result.returncode == 0, (
            "Opened Safari." if result.returncode == 0 else "I couldn't open Safari."
        )
    argument = f"https://{value}" if operation == "site" else value
    try:
        result = subprocess.run(
            ["/usr/bin/osascript", "-e", SAFARI_SCRIPT, operation, argument],
            capture_output=True, text=True, check=False, timeout=30,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        print(f"Safari error: {error}", file=sys.stderr)
        return False, "I couldn't reach Safari."
    if result.returncode:
        print(f"Safari error: {result.stderr.strip()}", file=sys.stderr)
        if "-1743" in result.stderr:
            return False, "Please allow Terminal to control Safari in your Mac's Automation settings."
        return False, "I couldn't control Safari. Check Terminal for the error."
    status = result.stdout.strip()
    if status.startswith("title:"):
        title = " ".join(status.removeprefix("title:").split())[:160]
        return bool(title), f"Your Safari tab is {title}." if title else "That tab has no title."
    if status == "ok":
        replies = {
            "new": "Opened a new Safari tab.",
            "site": f"Opened {value} in Safari.",
            "next": "Switched to the next Safari tab.",
            "previous": "Switched to the previous Safari tab.",
            "number": f"Switched to Safari tab {value}.",
        }
        return True, replies[operation]
    replies = {
        "no_window": "There's no open Safari window.",
        "out_of_range": f"There isn't a tab {value} in this Safari window.",
        "no_title": "That tab has no title.",
    }
    return False, replies.get(status, "I didn't get a result from Safari.")


def ollama(prompt, transcript, history, response_format=None):
    payload = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": prompt},
            *history,
            {"role": "user", "content": transcript},
        ],
        "stream": False,
        "think": False,
        "options": {"temperature": 0.2, "num_predict": 240},
        "keep_alive": "10m",
    }
    if response_format is not None:
        payload["format"] = response_format
    call = request.Request(
        OLLAMA_CHAT_URL, data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"}, method="POST",
    )
    # Keep voice transcripts on loopback even when a system proxy is configured.
    opener = request.build_opener(request.ProxyHandler({}))
    started = time.monotonic()
    with opener.open(call, timeout=60) as response:
        envelope = json.load(response)
    content = envelope["message"]["content"]
    if not isinstance(content, str) or not content.strip():
        raise ValueError("Ollama did not provide a response.")
    content = content.strip()
    elapsed = time.monotonic() - started
    return content, elapsed


def ask_qwen(transcript, history):
    requested_app = app_for(transcript)
    if requested_app:
        content, elapsed = ollama(ACTION_PROMPT, transcript, [], ACTION_SCHEMA)
    else:
        content, elapsed = ollama(ANSWER_PROMPT, transcript, history)
    if not requested_app:
        print(f"Ollama {MODEL}: {elapsed:.1f}s (reply)", flush=True)
        return None, content

    answer = json.loads(content)
    action = answer.get("action") if isinstance(answer, dict) else None
    app = MODEL_APPS.get(action) if isinstance(action, str) else None
    if app != requested_app:
        print(f"Ollama {MODEL}: {elapsed:.1f}s (action declined)", flush=True)
        return None, f"I couldn't confirm the app request. Try saying Open {requested_app}."
    print(f"Ollama {MODEL}: {elapsed:.1f}s ({action})", flush=True)
    return app, ""


def speak(text, voice=None, rate=None):
    print(text, flush=True)
    command = ["/usr/bin/say"]
    if voice:
        command.extend(["-v", voice])
    if rate is not None:
        command.extend(["-r", str(rate)])
    result = subprocess.run(command, input=text, text=True, check=False)
    if result.returncode != 0:
        raise RuntimeError("Speech failed. Use say -v '?' to list available voices.")


def capture(frames, is_speech, wait_seconds=3, command_seconds=3,
            pause_seconds=DEFAULT_PAUSE_SECONDS):
    """Collect a single utterance, retaining audio just before speech onset."""
    lead_in = deque(maxlen=10)
    command = []
    speech_run = 0
    quiet_run = 0
    end_silence_frames = round(pause_seconds * FRAMES_PER_SECOND)
    max_command_frames = round(command_seconds * FRAMES_PER_SECOND)
    start_frames = round(wait_seconds * FRAMES_PER_SECOND)
    for index, frame in enumerate(frames):
        voiced = is_speech(frame)
        if not command:
            lead_in.append(frame)
            speech_run = speech_run + 1 if voiced else 0
            if speech_run >= 3:
                command.extend(lead_in)
            elif index + 1 >= start_frames:
                return []
            continue
        command.append(frame)
        quiet_run = 0 if voiced else quiet_run + 1
        if quiet_run >= end_silence_frames or len(command) >= max_command_frames:
            # Keep a short tail for quiet consonants at the end of the phrase.
            trim = max(0, quiet_run - 5)
            return command[:-trim] if trim else command
    return command


def run(args):
    import numpy as np
    import sounddevice as sd
    import webrtcvad
    from faster_whisper import WhisperModel
    from openwakeword import utils
    from openwakeword.model import Model
    from scipy.signal import resample_poly

    print("Loading local speech model. First run downloads model files.", flush=True)
    transcriber = WhisperModel("base.en", device="cpu", compute_type="int8")
    detector = None
    if not args.transcript_test:
        utils.download_models(["hey_jarvis"])
        detector = Model(wakeword_models=["hey_jarvis"], inference_framework="onnx")

    microphone = sd.query_devices(args.device, "input")
    native_rate = int(microphone["default_samplerate"])
    block_size = round(native_rate / 50)
    divisor = gcd(RATE, native_rate)
    print(f"Microphone: {microphone['name']}", flush=True)
    vad = webrtcvad.Vad(3)
    min_rms = 32768 * 10 ** (args.min_dbfs / 20)

    def is_speech(frame):
        samples = frame.astype(np.float32)
        return np.sqrt(np.mean(samples * samples)) >= min_rms and vad.is_speech(
            frame.tobytes(), RATE
        )

    def open_mic():
        return sd.RawInputStream(device=args.device, samplerate=native_rate,
                                 channels=1, dtype="int16", blocksize=block_size)

    def frames(stream):
        while True:
            data, _ = stream.read(block_size)
            samples = np.frombuffer(data, dtype=np.int16)
            if native_rate != RATE:
                samples = np.clip(
                    resample_poly(samples.astype(np.float32),
                                  RATE // divisor, native_rate // divisor),
                    -32768, 32767,
                ).astype(np.int16)
            yield samples[:320]

    greeted = False
    following_up = False
    history = deque(maxlen=8)
    calendar = CalendarSession()
    while True:
        if detector is not None and not following_up:
            detector.reset()
            print("Waiting for Hey Jarvis. Press Control-C to stop.", flush=True)
            with open_mic() as stream:
                pending = []
                for frame in frames(stream):
                    pending.append(frame)
                    if len(pending) == 4:
                        scores = detector.predict(np.concatenate(pending))
                        pending.clear()
                        if max(scores.values(), default=0) >= args.threshold:
                            break
            if not greeted:
                speak(GREETING, args.voice, args.rate)
                greeted = True

        # Open a fresh stream after speaking so Jarvis doesn't transcribe itself.
        with open_mic() as stream:
            print("Listening for a follow-up." if following_up else
                  "Listening for your command.", flush=True)
            command = capture(
                frames(stream), is_speech,
                wait_seconds=args.follow_up_seconds if following_up else 3,
                command_seconds=args.command_seconds, pause_seconds=args.pause_seconds,
            )
        transcript = ""
        if command:
            audio = np.concatenate(command).astype(np.float32) / 32768
            segments, _ = transcriber.transcribe(
                audio, language="en", beam_size=1, condition_on_previous_text=False
            )
            transcript = " ".join(segment.text.strip() for segment in segments).strip()

        print(f"Heard: {transcript or '(nothing)'}", flush=True)
        if args.transcript_test:
            return 0 if transcript else 1

        was_follow_up = following_up
        following_up = False
        phrase = normalized(transcript)
        if not transcript or (was_follow_up and phrase in DONE):
            history.clear()
            calendar.reset()
            continue

        safari = safari_intent(transcript)
        if safari is not None:
            succeeded, reply = run_safari(*safari)
            speech = f"{reply} {FOLLOW_UP}" if succeeded else reply
            speak(speech, args.voice, args.rate)
            history.extend((
                {"role": "user", "content": transcript},
                {"role": "assistant", "content": reply},
            ))
            calendar.reset()
            following_up = True
            continue

        explicit_app = app_for(transcript)
        if explicit_app is None and (calendar.active or is_calendar_request(transcript)):
            try:
                following_up, reply = calendar.handle(transcript, phrase, history, ollama)
            except (OSError, ValueError, KeyError, TypeError) as error:
                print(f"Calendar request error: {error}", file=sys.stderr)
                reply = "I couldn't interpret that calendar request. Please try again."
                calendar.reset()
            speech = f"{reply} {FOLLOW_UP}" if reply.startswith("Added ") else reply
            speak(speech, args.voice, args.rate)
            history.extend((
                {"role": "user", "content": transcript},
                {"role": "assistant", "content": reply},
            ))
            continue

        calendar.reset()
        app = None if args.qwen_all else explicit_app
        if app is None:
            print(f"Asking {MODEL}...", flush=True)
            try:
                app, reply = ask_qwen(transcript, history)
            except (OSError, ValueError, KeyError, TypeError) as error:
                print(f"Ollama error: {error}", file=sys.stderr)
                speak("I couldn't get a response from Qwen. Check that Ollama is running.",
                      args.voice, args.rate)
                history.clear()
                continue

        if app is not None:
            result = subprocess.run(["/usr/bin/open", "-a", app], check=False)
            if result.returncode != 0:
                speak(f"I couldn't open {app}.", args.voice, args.rate)
                history.clear()
                continue
            reply = f"Opened {app}."

        history.extend((
            {"role": "user", "content": transcript},
            {"role": "assistant", "content": reply},
        ))
        speech = f"{reply} {FOLLOW_UP}" if app is not None else reply
        speak(speech, args.voice, args.rate)
        following_up = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--transcript-test", action="store_true",
                        help="capture one phrase and print the transcript")
    parser.add_argument("--device", type=int, help="microphone index")
    parser.add_argument("--list-inputs", action="store_true")
    parser.add_argument("--threshold", type=float, default=0.55)
    parser.add_argument("--min-dbfs", type=float, default=-42,
                        help="minimum speech level; -36 filters more quiet sound")
    parser.add_argument("--command-seconds", type=float, default=3,
                        help="maximum duration after speech starts (default: 3)")
    parser.add_argument("--qwen-all", action="store_true",
                        help="test Qwen on app commands too")
    parser.add_argument("--qwen-test", metavar="TEXT",
                        help="ask Qwen one typed question without using the mic or opening apps")
    parser.add_argument("--calendar-test", metavar="YYYY-MM-DD",
                        help="read calendar titles for a date without the microphone or Ollama")
    parser.add_argument("--safari-test", metavar="COMMAND",
                        help="run one typed Safari command without the mic or Ollama")
    parser.add_argument("--voice", help="installed macOS voice name")
    parser.add_argument("--rate", type=int, help="speech rate in words per minute")
    parser.add_argument("--pause-seconds", type=float, default=DEFAULT_PAUSE_SECONDS,
                        help="quiet time before ending a command (default: 0.65)")
    parser.add_argument("--follow-up-seconds", type=float, default=4,
                        help="time to start a follow-up (default: 4)")
    args = parser.parse_args()
    if args.rate is not None and not 80 <= args.rate <= 300:
        parser.error("--rate must be between 80 and 300 words per minute")
    if not 0.2 <= args.pause_seconds <= 2:
        parser.error("--pause-seconds must be between 0.2 and 2")
    if not 1 <= args.follow_up_seconds <= 10:
        parser.error("--follow-up-seconds must be between 1 and 10")
    if not 1 <= args.command_seconds <= 15:
        parser.error("--command-seconds must be between 1 and 15")
    if not -80 <= args.min_dbfs <= 0:
        parser.error("--min-dbfs must be between -80 and 0")
    try:
        if args.qwen_test is not None:
            app, reply = ask_qwen(args.qwen_test, [])
            print(f"Would open: {app}" if app else reply)
            return 0
        if sys.platform != "darwin":
            parser.exit(1, "Run this prototype on your Mac.\n")
        if args.calendar_test is not None:
            day = read_day(args.calendar_test)
            if day is None:
                parser.error("use a Calendar test date in YYYY-MM-DD format")
            first, last = day_range(day)
            result = eventkit({"op": "list", "start": first, "end": last})
            if result["status"] != "listed":
                print(result.get("error", "Calendar access failed."), file=sys.stderr)
                return 1
            print(event_summary(result["events"]) or "No events on that date.")
            return 0
        if args.safari_test is not None:
            action = safari_intent(args.safari_test)
            if action is None:
                parser.error("unrecognized Safari command")
            succeeded, reply = run_safari(*action)
            print(reply)
            return 0 if succeeded else 1
        if args.list_inputs:
            import sounddevice as sd
            print(sd.query_devices())
            return 0
        return run(args)
    except KeyboardInterrupt:
        print("\nJarvis stopped.")
        return 0
    except Exception as error:
        print(f"Jarvis could not continue: {type(error).__name__}: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
