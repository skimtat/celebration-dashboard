# Celebration Dashboard

Someone in your life deserves a moment. Celebration Dashboard turns any TV into a personalized tribute — a full-screen photo slideshow with fun trivia about the guest of honor that gets guests talking, laughing, and sharing stories all night long.

Great for graduations, milestone birthdays, retirements, baby showers, anniversaries — any occasion where someone deserves to feel seen.

![screenshot placeholder](https://placehold.co/1280x720/0a0a0f/f59e0b?text=Celebration+Dashboard)

## How it works

You run a small server on any computer in your house (Windows, Mac, or a Raspberry Pi), point it at a folder of photos and a list of fun facts, and then display it on your TV. That's it.

**Two ways to get it on your TV:**

| Option | Best for | What you need |
|---|---|---|
| **Smart TV / browser** | Quick setup, no extra hardware | A smart TV with a browser, or any laptop/tablet HDMI'd to the TV |
| **Raspberry Pi kiosk** | Plug-and-forget, runs forever | A ~$35 Pi connected to your TV — boots straight into the dashboard |

### The simple setup (Windows or Mac)

Run the server on your everyday computer and pull it up on your TV in minutes:

1. Install Node.js if you don't have it — [nodejs.org](https://nodejs.org)
2. Clone this repo, drop in photos and facts, run `npm start`
3. On your **smart TV**: open the browser and go to `http://YOUR-COMPUTER-IP:3001`
   - Find your IP: Windows → `ipconfig`, Mac → `System Settings → Wi-Fi → Details`
4. Or just **HDMI your laptop to the TV** and go full-screen in Chrome (`F11`)

Put it on while guests arrive and let the photos and trivia do the talking.

### The permanent setup (Raspberry Pi)

A Pi plugged into your TV becomes a dedicated celebration display — no laptop needed, boots straight to the dashboard. See [Raspberry Pi kiosk setup](#raspberry-pi-kiosk-setup) below for the full walkthrough.

## Features

- **Photo wall** — cycles through any folder of photos (JPG, PNG, HEIC, WEBP, MP4, MOV)
- **Fun facts trivia** — question → countdown → answer reveal, fully customizable via JSON
- **Zero-dependency display** — runs locally, no cloud services required
- **Kiosk-ready** — designed for TV / Raspberry Pi display at 1080p

## Quick start

### 1. Clone & install

```bash
git clone https://github.com/yourusername/celebration-dashboard.git
cd celebration-dashboard
npm install
```

### 2. Configure

```bash
cp .env.example .env
```

Edit `.env`:

```env
PERSON_NAME=Alex
PERSON_SUBTITLE=Class of 2026
PERSON_EMOJI=🎓
PHOTOS_DIR=/absolute/path/to/photos
PHOTO_INTERVAL_SECONDS=15
PORT=3001
```

### 3. Customize facts

Edit `server/data/facts.json` with your own questions and answers:

```json
[
  { "question": "Alex's favorite color", "answer": "Blue" },
  { "question": "Alex's dream job at age 5", "answer": "Astronaut" }
]
```

### 4. Run

**Development** (hot reload):
```bash
npm run dev
```

**Production** (build then serve):
```bash
npm run build
npm start
```

Open `http://localhost:3001` in a browser or point a kiosk at it.

## Raspberry Pi kiosk setup

Tested on Pi 3B with Raspberry Pi OS Bookworm (Debian 13) and a 1080p TV over HDMI.

### OS & desktop session

Bookworm uses **labwc (Wayland)** by default — not LXDE/Openbox/X11. All kiosk setup below assumes labwc. Do not use `--ozone-platform=x11` or `DISPLAY=:0` patterns; they produce a white screen on autostart even though they appear to work from an SSH terminal.

### Autostart chain

```
lightdm → labwc → ~/.config/labwc/autostart → ~/start-dashboard.sh
```

**Do not** use `~/.config/autostart/*.desktop` files. `lxsession-xdg-autostart` runs those outside the labwc session, so `WAYLAND_DISPLAY` is unset and Chromium cannot connect to the compositor.

### `~/.config/labwc/autostart`

```bash
/usr/bin/kanshi &
bash /home/pi/start-dashboard.sh &
```

### `~/start-dashboard.sh`

Replace `192.168.1.68:3001` with your server's IP and port, or use `http://localhost:3001` if the server runs on the Pi itself.

```bash
#!/bin/bash

LOG=/tmp/kiosk.log
exec >> $LOG 2>&1

echo "[$(date)] start-dashboard.sh started"
echo "  WAYLAND_DISPLAY=$WAYLAND_DISPLAY  DISPLAY=$DISPLAY  XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR"

# Wait until the dashboard server is actually reachable
until curl -s --connect-timeout 2 http://192.168.1.68:3001 > /dev/null 2>&1; do
    sleep 2
done
echo "[$(date)] Server reachable (uptime: $(awk '{print int($1)}' /proc/uptime)s)"

# Wait for system to settle (2 min uptime). Early boot causes repeated GPU/network crashes.
UPTIME=$(awk '{print int($1)}' /proc/uptime)
if [ $UPTIME -lt 120 ]; then
    WAIT=$((120 - UPTIME))
    echo "[$(date)] Waiting ${WAIT}s for system to settle"
    sleep $WAIT
fi
echo "[$(date)] System settled - launching"

fix_and_launch() {
  # Prevent the "Restore pages?" dialog — Pi always shuts down Chromium uncleanly
  python3 -c "
import json
path = '/home/pi/.config/chromium/Default/Preferences'
try:
    with open(path) as f:
        p = json.load(f)
    p.setdefault('profile', {})['exit_type'] = 'Normal'
    p.setdefault('profile', {})['exited_cleanly'] = True
    with open(path, 'w') as f:
        json.dump(p, f)
except:
    pass
"
  rm -f ~/.config/chromium/SingletonLock \
         ~/.config/chromium/SingletonCookie \
         ~/.config/chromium/SingletonSocket

  echo "[$(date)] Launching Chromium (native Wayland)"

  chromium \
    --ozone-platform=wayland \
    --no-gl-override \
    --kiosk \
    --noerrdialogs \
    --disable-infobars \
    --no-first-run \
    --force-device-scale-factor=1.5 \
    http://192.168.1.68:3001

  echo "[$(date)] Chromium exited (code $?)"
}

while true; do
  fix_and_launch
  sleep 5
done
```

Make it executable: `chmod +x ~/start-dashboard.sh`

### Key flags explained

| Flag | Why |
|---|---|
| `--ozone-platform=wayland` | Required for Wayland. Using `x11` gives a white screen on autostart. |
| `--no-gl-override` | Prevents the `/usr/bin/chromium` wrapper from adding `--use-angle=gles`, which conflicts with VideoCore IV. |
| `--force-device-scale-factor=1.5` | Scales UI up on a 1080p TV at normal viewing distance. Adjust to taste. |
| ~~`--disable-gpu`~~ | **Do not use** — causes white screen in Wayland kiosk mode. |

Pi 3B GPU (VideoCore IV) only supports OpenGL ES 2.0. Chromium logs ES 3.0 errors on startup but falls back to software rendering automatically — these errors are harmless.

### Debugging

```bash
# View kiosk log after boot
ssh pi "cat /tmp/kiosk.log"

# Take a screenshot via Wayland (requires grim installed: sudo apt install grim)
ssh pi "WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 grim /tmp/screenshot.png"
scp pi:/tmp/screenshot.png ./pi-screenshot.png

# Reboot interactively (sudo needed)
ssh -t pi "sudo reboot"
```

## Photo folder tips

- Supports: `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.heif`, `.mp4`, `.mov`, `.webm`, `.m4v`
- HEIC files (from iPhone) are automatically converted on first load and cached
- Images are auto-resized to 1920×1080 max and cached — originals are never modified

## License

MIT
