# ภาพประกอบนิทาน "กระต่ายหาแครอท" สไตล์เรียบ โทนพาสเทล (สร้างใหม่ทั้งหมด)
import math

W, H = 1600, 1000
INK = "#4c6650"

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'

def sky(color="#cfe3ec", w=W, h=H):
    return f'<rect width="{w}" height="{h}" fill="{color}"/>'

def sun(x, y, r=70, color="#f3d29b"):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'

def cloud(x, y, s=1):
    return (f'<g transform="translate({x},{y}) scale({s})" fill="#f7f5ee" opacity="0.9">'
            '<rect x="-90" y="-22" width="180" height="44" rx="22"/><circle cx="-25" cy="-25" r="32"/><circle cx="25" cy="-18" r="26"/></g>')

def hills(w=W, h=H, back="#a9c4a5", front="#8fb08d"):
    return (f'<path d="M0 {h*0.62} Q {w*0.25} {h*0.48} {w*0.55} {h*0.64} T {w} {h*0.6} V {h} H 0 Z" fill="{back}"/>'
            f'<path d="M0 {h*0.75} Q {w*0.35} {h*0.62} {w*0.7} {h*0.76} T {w} {h*0.72} V {h} H 0 Z" fill="{front}"/>')

def bush(x, y, s=1, color="#6f9a72"):
    return (f'<g transform="translate({x},{y}) scale({s})" fill="{color}">'
            '<circle cx="-60" cy="0" r="55"/><circle cx="0" cy="-30" r="70"/><circle cx="65" cy="0" r="55"/><rect x="-115" y="0" width="235" height="45" rx="20"/></g>')

def flower(x, y, c="#f2b8a8"):
    petals = "".join(f'<circle cx="{x+14*math.cos(a)}" cy="{y+14*math.sin(a)}" r="10" fill="{c}"/>' for a in [i*math.pi*2/5 for i in range(5)])
    return f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y+55}" stroke="{INK}" stroke-width="5"/>{petals}<circle cx="{x}" cy="{y}" r="8" fill="#f3d29b"/>'

def rabbit(x, y, s=1, mood="happy", arms="down"):
    eyes = ('<path d="M-28 -6 q8 -10 16 0" stroke="#3a3a3a" stroke-width="5" fill="none" stroke-linecap="round"/>'
            '<path d="M12 -6 q8 -10 16 0" stroke="#3a3a3a" stroke-width="5" fill="none" stroke-linecap="round"/>') if mood == "sleepy" else \
           '<circle cx="-20" cy="-8" r="7" fill="#3a3a3a"/><circle cx="20" cy="-8" r="7" fill="#3a3a3a"/>'
    mouth = '<ellipse cx="0" cy="22" rx="9" ry="7" fill="#c86f5f"/>' if mood == "surprised" else \
            '<path d="M-12 16 q12 12 24 0" stroke="#3a3a3a" stroke-width="4" fill="none" stroke-linecap="round"/>' if mood != "sad" else \
            '<path d="M-12 24 q12 -10 24 0" stroke="#3a3a3a" stroke-width="4" fill="none" stroke-linecap="round"/>'
    if arms == "up":
        arm = ('<path d="M-45 40 L-85 -25" stroke="#ece7dc" stroke-width="22" stroke-linecap="round"/>'
               '<path d="M45 40 L85 -25" stroke="#ece7dc" stroke-width="22" stroke-linecap="round"/>')
    elif arms == "tummy":
        arm = '<path d="M-45 70 Q 0 100 40 75" stroke="#ece7dc" stroke-width="22" fill="none" stroke-linecap="round"/>'
    else:
        arm = ('<path d="M-48 50 L-60 105" stroke="#ece7dc" stroke-width="22" stroke-linecap="round"/>'
               '<path d="M48 50 L60 105" stroke="#ece7dc" stroke-width="22" stroke-linecap="round"/>')
    return (f'<g transform="translate({x},{y}) scale({s})">'
            '<ellipse cx="0" cy="95" rx="70" ry="80" fill="#f4f1ea"/>'
            '<ellipse cx="0" cy="110" rx="40" ry="48" fill="#fbf9f4"/>'
            '<ellipse cx="-45" cy="170" rx="34" ry="16" fill="#ece7dc"/><ellipse cx="45" cy="170" rx="34" ry="16" fill="#ece7dc"/>'
            f'{arm}'
            '<ellipse cx="-28" cy="-110" rx="20" ry="70" fill="#f4f1ea"/><ellipse cx="-28" cy="-105" rx="9" ry="50" fill="#f2c4bb"/>'
            '<ellipse cx="28" cy="-110" rx="20" ry="70" fill="#f4f1ea"/><ellipse cx="28" cy="-105" rx="9" ry="50" fill="#f2c4bb"/>'
            '<circle cx="0" cy="0" r="62" fill="#f4f1ea"/>'
            f'{eyes}<circle cx="-34" cy="14" r="9" fill="#f2c4bb"/><circle cx="34" cy="14" r="9" fill="#f2c4bb"/>'
            '<path d="M-7 6 h14 l-7 8 z" fill="#e8a089"/>'
            f'{mouth}</g>')

def elephant(x, y, s=1, trunk="down", flip=False):
    t = 'M-95 -10 q-30 60 -10 110 q8 15 22 4 q-14 -50 10 -95' if trunk == "down" else 'M-95 -10 q-70 -10 -90 -70 q-4 -18 12 -18 q20 50 80 50'
    sx = -s if flip else s
    return (f'<g transform="translate({x},{y}) scale({sx},{s})" fill="#b9c7d6">'
            '<ellipse cx="40" cy="60" rx="140" ry="105"/>'
            '<rect x="-40" y="110" width="48" height="90" rx="20"/><rect x="40" y="110" width="48" height="90" rx="20"/>'
            '<rect x="110" y="100" width="48" height="95" rx="20"/>'
            '<circle cx="-60" cy="-20" r="75"/>'
            f'<path d="{t}" stroke="#b9c7d6" stroke-width="34" fill="none" stroke-linecap="round"/>'
            '<ellipse cx="-10" cy="-10" rx="55" ry="68" fill="#a7b7c9"/>'
            '<circle cx="-85" cy="-35" r="8" fill="#3a3a3a"/>'
            '<path d="M-100 -2 q10 10 22 2" stroke="#3a3a3a" stroke-width="4" fill="none" stroke-linecap="round"/>'
            '<circle cx="-62" cy="-10" r="9" fill="#e9c6c3"/></g>')

def carrot(x, y, s=1, rot=0):
    return (f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">'
            '<path d="M-6 -40 q-14 -30 -4 -50 M6 -40 q14 -30 4 -50 M0 -40 q0 -35 0 -55" stroke="#6f9a72" stroke-width="10" fill="none" stroke-linecap="round"/>'
            '<path d="M-26 -38 Q 0 -50 26 -38 L 6 60 Q 0 72 -6 60 Z" fill="#ec9a5c"/>'
            '<path d="M-14 -10 h12 M-8 18 h12 M-4 42 h8" stroke="#d27f45" stroke-width="5" stroke-linecap="round"/></g>')

def garden(x, y, w=520, h=110, sprouts=True):
    rows = "".join(f'<path d="M{x+30} {y+25+i*30} H {x+w-30}" stroke="#8a6a4f" stroke-width="6" stroke-linecap="round" opacity="0.6"/>' for i in range(3))
    sp = ""
    if sprouts:
        for i in range(6):
            sx = x + 60 + i * (w - 120) / 5
            sp += f'<path d="M{sx} {y+10} q-12 -22 -4 -34 M{sx} {y+10} q12 -22 4 -34" stroke="#6f9a72" stroke-width="8" fill="none" stroke-linecap="round"/>'
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="24" fill="#a88466"/>{rows}{sp}'

def holes(x, y, n=5, w=520):
    return "".join(f'<ellipse cx="{x+60+i*(w-120)/(n-1)}" cy="{y}" rx="22" ry="10" fill="#6b4f3a"/>' for i in range(n))

def ball(x, y, r=40):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="#f2b8a8"/>'
            f'<path d="M{x-r} {y} Q {x} {y-r*0.6} {x+r} {y}" stroke="#fbf9f4" stroke-width="8" fill="none"/>')

def block(x, y, s=60, c="#a7c4de", rot=0):
    return f'<g transform="translate({x},{y}) rotate({rot})"><rect x="{-s/2}" y="{-s/2}" width="{s}" height="{s}" rx="10" fill="{c}"/><rect x="{-s/4}" y="{-s/4}" width="{s/2}" height="{s/2}" rx="6" fill="#fbf9f4" opacity="0.6"/></g>'

def duck(x, y):
    return (f'<g transform="translate({x},{y})"><ellipse cx="0" cy="20" rx="48" ry="30" fill="#f3d29b"/><circle cx="-30" cy="-12" r="24" fill="#f3d29b"/>'
            '<path d="M-56 -12 l-20 6 l20 6 z" fill="#ec9a5c"/><circle cx="-36" cy="-18" r="4" fill="#3a3a3a"/></g>')

def burrow(x, y):
    return f'<ellipse cx="{x}" cy="{y}" rx="150" ry="95" fill="#7f9c7f"/><ellipse cx="{x}" cy="{y+25}" rx="90" ry="65" fill="#4f6551"/>'

def thought(x, y, inner):
    return (f'<circle cx="{x-120}" cy="{y+110}" r="12" fill="#fbf9f4"/><circle cx="{x-90}" cy="{y+75}" r="20" fill="#fbf9f4"/>'
            f'<ellipse cx="{x}" cy="{y}" rx="110" ry="80" fill="#fbf9f4"/>{inner}')

def sparkle(x, y, s=1, c="#f3d29b"):
    return f'<path transform="translate({x},{y}) scale({s})" d="M0 -22 L6 -6 L22 0 L6 6 L0 22 L-6 6 L-22 0 L-6 -6 Z" fill="{c}"/>'

def heart(x, y, s=1):
    return f'<path transform="translate({x},{y}) scale({s})" d="M0 12 C -30 -10 -18 -34 0 -18 C 18 -34 30 -10 0 12 Z" fill="#f2a8a0"/>'

# ---------- ฉาก ----------
def p1s1():  # เช้าวันใหม่: กระต่ายยืดตัวหน้าโพรง
    return svg(W, H, sky("#f6e3cc") + sun(1300, 230, 110, "#f3c98b") + cloud(400, 180, 1.2) + cloud(900, 120, 0.8)
               + hills() + burrow(420, 720) + flower(1150, 700) + flower(1230, 730, "#c9b6e4") + flower(1080, 760, "#f3d29b")
               + rabbit(760, 560, 1.05, "sleepy", "up") + sparkle(1100, 360) + sparkle(560, 330, 0.7))

def p1s2():  # ท้องร้อง อยากกินแครอท
    return svg(W, H, sky() + sun(220, 180, 70) + cloud(1200, 150) + hills()
               + rabbit(800, 560, 1.05, "happy", "tummy") + thought(1180, 300, carrot(1150, 320, 0.9, -20) + carrot(1220, 320, 0.9, 20))
               + bush(260, 780, 0.9) + flower(1350, 760))

def p2s1():  # แปลงผักว่าง แครอทหาย
    return svg(W, H, sky() + cloud(300, 160) + cloud(1250, 210, 0.9) + hills()
               + garden(520, 700, 640, 140, sprouts=False) + holes(520, 740, 6, 640)
               + rabbit(330, 560, 0.95, "surprised", "up") + sparkle(1250, 560, 1.2, "#fbf9f4") + bush(1380, 790, 0.8))

def p2s2():  # ของเล่นเกลื่อนรอบแปลง
    return svg(W, H, sky("#d9e6dc") + cloud(1100, 150) + hills()
               + garden(560, 690, 600, 130, sprouts=False) + holes(560, 730, 5, 600)
               + ball(480, 880, 45) + block(1250, 870, 70, "#a7c4de", 12) + block(1330, 900, 55, "#f3d29b", -10) + duck(700, 890) + block(1000, 905, 50, "#c9b6e4", 25)
               + rabbit(300, 560, 0.9, "sad", "down"))

def p3s1():  # เพื่อนช้างชี้ไปที่พุ่มไม้
    return svg(W, H, sky() + sun(1380, 170, 70) + cloud(500, 150) + hills()
               + bush(1250, 760, 1.25) + elephant(800, 560, 1.0, "up", flip=True) + rabbit(330, 600, 0.8, "happy", "down"))

def p3s2():  # เจอแครอท แบ่งกันกิน
    return svg(W, H, sky("#f6e3cc") + sun(800, 170, 90, "#f3c98b") + cloud(300, 170) + cloud(1300, 140, 0.9) + hills()
               + elephant(1100, 560, 0.95, "down") + rabbit(500, 590, 0.9, "happy", "up")
               + carrot(770, 720, 1.6, -15) + carrot(860, 740, 1.2, 20) + heart(700, 330, 1.4) + heart(820, 280, 1) + bush(180, 800, 0.8))

def cover():
    w, h = 600, 800
    return svg(w, h, sky("#f2d8c4", w, h) + cloud(140, 120, 0.7) + cloud(470, 190, 0.5)
               + f'<path d="M0 560 Q 300 470 600 560 V 800 H 0 Z" fill="#c8b998"/>'
               + rabbit(300, 420, 0.95, "happy", "up") + carrot(450, 610, 1.1, 25) + sparkle(120, 330, 0.8, "#fbf9f4"))

# ---------- ไอคอนภารกิจ (SVG 128x128) ----------
def icon_jump():
    return svg(128, 128, '<circle cx="64" cy="64" r="62" fill="#e3efe2"/>'
               '<g transform="translate(64,62) scale(0.32)"><ellipse cx="-28" cy="-110" rx="20" ry="70" fill="#fff"/><ellipse cx="28" cy="-110" rx="20" ry="70" fill="#fff"/>'
               '<circle r="62" fill="#fff"/><circle cx="-20" cy="-8" r="8" fill="#3a3a3a"/><circle cx="20" cy="-8" r="8" fill="#3a3a3a"/><path d="M-12 16 q12 12 24 0" stroke="#3a3a3a" stroke-width="5" fill="none"/></g>'
               '<path d="M22 104 q20 -26 42 0 q22 -26 42 0" stroke="#7ea486" stroke-width="6" fill="none" stroke-linecap="round"/>')

def icon_toys():
    return svg(128, 128, '<circle cx="64" cy="64" r="62" fill="#f6ead9"/>'
               '<rect x="28" y="62" width="72" height="42" rx="8" fill="#a88466"/><rect x="24" y="56" width="80" height="12" rx="5" fill="#8a6a4f"/>'
               '<circle cx="48" cy="46" r="14" fill="#f2b8a8"/><rect x="66" y="32" width="24" height="24" rx="5" fill="#a7c4de" transform="rotate(10 78 44)"/>')

def icon_elephant():
    return svg(128, 128, '<circle cx="64" cy="64" r="62" fill="#e4ebf2"/>'
               '<circle cx="56" cy="62" r="30" fill="#b9c7d6"/><ellipse cx="74" cy="60" rx="18" ry="24" fill="#a7b7c9"/>'
               '<path d="M42 70 q-8 22 6 32" stroke="#b9c7d6" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="48" cy="54" r="4" fill="#3a3a3a"/>'
               '<path d="M94 46 q10 16 0 32 M104 38 q16 24 0 48" stroke="#7ea486" stroke-width="5" fill="none" stroke-linecap="round"/>')
