# Celebration Dashboard

A full-screen kiosk app for parties and celebrations. Display a photo slideshow alongside a trivia/fun-facts card for the guest of honor — great for graduation parties, birthdays, retirements, and more.

![screenshot placeholder](https://placehold.co/1280x720/0a0a0f/f59e0b?text=Celebration+Dashboard)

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

Run on a Pi with a TV using Chromium in kiosk mode:

```bash
chromium-browser --kiosk --noerrdialogs --disable-infobars http://localhost:3001
```

Or with Wayland/labwc, add to your autostart:

```
chromium-browser --kiosk --ozone-platform=wayland http://localhost:3001 &
```

## Photo folder tips

- Supports: `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.heif`, `.mp4`, `.mov`, `.webm`, `.m4v`
- HEIC files (from iPhone) are automatically converted on first load and cached
- Images are auto-resized to 1920×1080 max and cached — originals are never modified

## License

MIT
