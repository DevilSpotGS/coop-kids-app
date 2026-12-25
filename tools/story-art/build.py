# สร้างภาพและเสียงชั่วคราวของนิทาน "กระต่ายหาแครอท" ลงใน frontend/public/media
# ต้องมี: pip install cairosvg และโปรแกรม espeak-ng, ffmpeg
# คำสั่ง (รันจากโฟลเดอร์รากของโปรเจกต์): python tools/story-art/build.py [--no-audio]
import os, subprocess, sys
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import art  # noqa: E402
from script import MISSIONS, PARTS  # noqa: E402

OUT = os.path.join(HERE, "..", "..", "frontend", "public", "media")
os.makedirs(f"{OUT}/stories/rabbit", exist_ok=True)
os.makedirs(f"{OUT}/missions", exist_ok=True)

for name in ["p1s1", "p1s2", "p2s1", "p2s2", "p3s1", "p3s2", "cover"]:
    cairosvg.svg2png(bytestring=getattr(art, name)().encode(), write_to=f"{OUT}/stories/rabbit/{name}.png")
for key in MISSIONS:
    with open(f"{OUT}/missions/{key}.svg", "w") as f:
        f.write(getattr(art, f"icon_{key}")())


def tts(text, path):
    wav = path + ".wav"
    subprocess.run(["espeak-ng", "-v", "th", "-s", "130", "-p", "60", "-w", wav, text], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "adelay=300,apad=pad_dur=0.6,loudnorm=I=-16:TP=-1.5",
                    "-ac", "1", "-ar", "44100", "-b:a", "96k", path], check=True)
    os.remove(wav)


if "--no-audio" not in sys.argv:
    for pi, (_title, scenes) in enumerate(PARTS, 1):
        for si, text in enumerate(scenes, 1):
            tts(text, f"{OUT}/stories/rabbit/p{pi}s{si}.mp3")
    for key, text in MISSIONS.items():
        tts(text, f"{OUT}/missions/{key}.mp3")
print("สร้างไฟล์เสร็จแล้วที่", os.path.normpath(OUT))
