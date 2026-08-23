# V10 Snake Arena — Online PC Game

## What was improved
- Server-authoritative map border death.
- Hitting the border removes the player from the arena and returns them to the lobby.
- Play again joins a fresh arena session.
- Smooth client interpolation for network snapshots.
- Faster snake rendering using a single body stroke instead of hundreds of circles.
- Reduced canvas pixel density for better FPS on mid-range PCs.
- Minimap showing your position and other players.
- Mouse cursor remains visible.
- 30Hz game simulation + 15Hz network snapshots + client-side interpolation.

## Run locally
```bash
npm install
npm start
```
Open:
http://localhost:3000

Open two browser windows to test multiplayer.

## Controls
- Mouse = steer
- Hold left mouse = boost
- Map border = death → lobby

## FPS note
The renderer is optimized to target 60+ FPS, but an absolute 60 FPS cannot be guaranteed on every PC/browser because hardware and background load vary.
