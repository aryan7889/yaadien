"""The reel's speaking voice, from Sarvam (real credits, very few): engine/.venv/Scripts/python web/film/reel/voice.py [speaker ...]
An AI voice, for this advert only, because the owner asked for it. The app itself never uses one.
Lines go to output/reel/voice/<speaker>/ and are kept: delete one to have it made again. The reel without a voice
(output/reel/yaadien-reel.mp4, from render.mjs) stays as it is; the one with it is yaadien-reel-<speaker>.mp4."""
import base64
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "engine"))
import config  # noqa: E402

SPEAKERS = ["aditi_en_stories", "shubh_en_narration_gentle"]
# When a line starts, when it must have ended, and the words. Hindi words are in their own script, so that they are said right.
LINES = [
    (0.30, 2.00, "You moved to the city."),
    (2.35, 4.95, "But life back home never stopped."),
    (5.30, 7.05, "So many little moments..."),
    (7.10, 9.05, "you never got to hear about."),
    (9.20, 11.40, "What if distance didn't mean missing out?"),
    (11.55, 13.00, "Meet यादें."),
    (13.35, 16.80, "Everyone tells the same story, in their own way."),
    (17.15, 19.00, "You discover what you missed."),
    (19.20, 21.10, "And every memory stays."),
    (21.50, 23.20, "Even when you're far away..."),
    (23.30, 26.05, "you're still part of every little moment."),
    (26.30, 27.00, "यादें."),
    (27.10, 29.85, "Distance separates homes, not memories."),
]


def ffmpeg(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], check=True, capture_output=True, text=True, encoding="utf-8").stderr


def seconds(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]))


def loudness(path):
    """How loud a line is on average, so that every line can be brought to the same level."""
    said = ffmpeg("-i", str(path), "-af", "apad=pad_dur=1,ebur128", "-f", "null", "-")
    return float(said[said.rindex("I:") + 2:].split()[0])


def mix_in(folder, speaker):
    """The voice over the music, which steps back under every line. The picture is copied, not made again."""
    reel, music = ROOT / "output" / "reel", folder.parent / "music.wav"
    subprocess.run(["node", str(Path(__file__).with_name("music.mjs")), str(music)], check=True, capture_output=True)
    sound = (
        "[1:a]highpass=f=28,equalizer=f=230:t=o:w=1.4:g=-2.5,treble=g=6:f=2600,volume=2dB[m];"
        "[2:a]acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=1.5,treble=g=2:f=5000,aformat=channel_layouts=stereo,asplit[v][key];"
        "[m][key]sidechaincompress=threshold=0.03:ratio=5:attack=40:release=450[low];"
        "[low][v]amix=inputs=2:normalize=0,volume=3dB,alimiter=limit=0.84:attack=4:release=90:level=0[o]")
    ffmpeg("-i", str(reel / "yaadien-reel.mp4"), "-i", str(music), "-i", str(folder / "voice.wav"), "-filter_complex", sound, "-map", "0:v", "-map", "[o]",
           "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", "30", "-movflags", "+faststart", str(reel / f"yaadien-reel-{speaker}.mp4"))


def main(speaker):
    folder = ROOT / "output" / "reel" / "voice" / speaker
    folder.mkdir(parents=True, exist_ok=True)
    client, placed = None, []
    for n, (start, end, text) in enumerate(LINES):
        line, room, pace = folder / f"{n:02}.wav", end - start, 1.0
        for _ in range(3):
            raw = folder / f"{n:02}-{pace:.2f}.wav"
            if not raw.exists():
                client = client or config.get_client()
                answer = client.text_to_speech.convert(text=text, language_code="en-IN", speaker=speaker, model="bulbul:v4-flash", pace=pace, temperature=0.5, speech_sample_rate=48000)
                raw.write_bytes(base64.b64decode(answer.audios[0]))
            # Silence off both ends.
            quiet = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03"
            ffmpeg("-i", str(raw), "-af", f"{quiet},areverse,{quiet},areverse,highpass=f=80", "-ar", "48000", "-ac", "1", str(line))
            long = seconds(line)
            if long <= room * 1.03 or pace >= 1.35:
                break
            # Too long for its scene: say it again, faster. That sounds better than squeezing it.
            pace = min(1.35, round(pace * long / room + 0.02, 2))
        faster = max(1.0, long / room)
        print(f"{n:02} {start:5.2f}  {long:.2f} s of {room:.2f}  pace {pace}{f'  x{faster:.2f}' if faster > 1 else ''}  {text}")
        placed.append((line, start, faster, -17 - loudness(line)))
    inputs = [a for line, *_ in placed for a in ("-i", str(line))]
    parts = [f"[{i}:a]{f'atempo={k:.4f},' if k > 1 else ''}volume={gain:.2f}dB,adelay={round(s * 1000)}[v{i}]" for i, (_, s, k, gain) in enumerate(placed)]
    mix = "".join(f"[v{i}]" for i in range(len(placed)))
    ffmpeg(*inputs, "-filter_complex", ";".join(parts) + f";{mix}amix=inputs={len(placed)}:normalize=0,apad=whole_dur=30[o]", "-map", "[o]", "-t", "30", "-ar", "48000", str(folder / "voice.wav"))
    mix_in(folder, speaker)


if __name__ == "__main__":
    for name in sys.argv[1:] or SPEAKERS:
        print(name)
        main(name)
