"""Offline metadata check for the AIT recording. No uploading or modification."""
import argparse
import json
import math
import pathlib
import shutil
import subprocess
import sys

def inspect_metadata(data, suffix):
    streams = data.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    checks = []
    try:
        duration = float(data.get("format", {}).get("duration", "nan"))
    except (ValueError, TypeError):
        duration = float("nan")
    checks.append(("Duration 120–180 seconds", math.isfinite(duration) and 120 <= duration <= 180))
    w = h = 0
    rotation = 0
    if video:
        w, h = video.get("width", 0), video.get("height", 0)
        for side in video.get("side_data_list", []):
            if "rotation" in side:
                rotation = side["rotation"]
                break
        else:
            rotation = video.get("tags", {}).get("rotate", 0)
        try:
            rotation = int(rotation)
        except (ValueError, TypeError):
            rotation = 1
        if rotation % 180 == 90:
            w, h = h, w
    portrait = isinstance(w, int) and isinstance(h, int) and w > 0 and h > 0 and rotation % 90 == 0 and w < h and abs(w / h - 9 / 16) <= .005
    checks.append(("Portrait 9:16 displayed dimensions", portrait))
    checks.append(("Audio stream present (manual narration review required)", audio is not None))
    fmt = data.get("format", {}).get("format_name", "").split(",")
    preferred = [("1080 × 1920 displayed resolution", (w, h) == (1080, 1920)), ("MP4 container and extension", "mp4" in fmt and suffix.lower() == ".mp4")]
    return checks, preferred

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=pathlib.Path)
    args = parser.parse_args()
    if not args.video.is_file() or not shutil.which("ffprobe"):
        print("FAIL: existing video and FFprobe on PATH required.")
        return 1
    try:
        result = subprocess.run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(args.video.resolve())], check=True, capture_output=True, text=True, timeout=30)
        checks, preferred = inspect_metadata(json.loads(result.stdout), args.video.suffix)
    except (subprocess.SubprocessError, OSError, ValueError, TypeError):
        print("FAIL: unable to inspect local video metadata.")
        return 1
    for label, passed in checks:
        print(("PASS" if passed else "FAIL") + " " + label)
    for label, passed in preferred:
        print(("PASS" if passed else "PREFERRED FORMAT NOT MET") + " " + label)
    print("Manual review still required: readable screens, narration language/clarity, actual working features, disclosures, permissions and absence of secrets/private data.")
    return 0 if all(passed for _, passed in checks) else 1

if __name__ == "__main__":
    sys.exit(main())
