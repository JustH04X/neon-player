# Neon Player

An in-game music player for Windows: Apple Music and YouTube Music, with a smart DJ, lyrics and a full-screen mood view.

## Setting it up
1. Install [Node.js](https://nodejs.org) (LTS), [Python](https://www.python.org/downloads/) and [Git](https://git-scm.com/download/win).
2. For full Apple Music songs, make a free castLabs account in Command Prompt:
       py -m pip install --upgrade castlabs-evs
       py -m castlabs_evs.account signup
3. Download this repository (Code > Download ZIP), unzip it and double-click `run.bat`.
4. In settings, press **Sign in** and log in with your own Apple Music account.

`setup\make-exe.bat` builds `Neon Player.exe` and adds a desktop shortcut.

## Updating
Settings > More > Updates from GitHub > **Check for updates**.

made by h04x <3 with Claude

## Welcome tour

Shows once on first launch. Replay it from Settings.

## Journal

Open the chart button on the bar (DJ, Stats and Journal live there) and pick **Journal** for a calendar of what you played. Each day shows the cover of its most-played song. Click a day to see its songs or play them again.

## Hearted songs

The heart button adds the current song to **Hearted songs**, shown on Home and at the top of the Songs tab. Press it again to remove it (an Apple Music song stays in your Apple library).

## Wavy outline

Settings, Look. The outline becomes a line that dances with the music and reaches outside the player. Off in game mode.

## Compact bar

Settings, Look, Player shape. One slim bar with the library and settings dropping from it (or rising, if you keep it low on the screen).

## Music map

Press “...” then Music map (or Map in the DJ tab). Every song you’ve played is a star, grouped by artist or genre. Drag, zoom, click a star to play it, or circle a few to make a mix. “New for you” suggests songs like yours (from YouTube Music) and genre charts (from iTunes).

## Listen together

Press “...” then Listen together. **Create a room** and send the code, or **Join with a code**. A friend without Neon Player can use the web page with their own Spotify (Premium): copy the link for Spotify friends. Play, pause, skip and position stay in step. Only names, the service used and song titles and timings are sent, through free public relays, locked with the room code.

## Dancing panda

Sits by the player and dances to the drum hits, parties on a drop and naps when the music stops. It dresses and dances to suit the song (80s disco, rock, hip-hop, Latin, club, chill), and wears a Santa hat in December; to know the genre, the song title and artist are sent to Apple’s public song search. Pick an outfit yourself in Settings. Never blocks clicks. Settings, Look.

## Full screen effects

Full screen covers the Windows taskbar too.

A neon edge, spectrum, rings off the cover on each drum hit and a random effect on a beat drop (confetti, fireworks, lightning, stars, light beams or shockwaves). Preview them in Settings, Look. Turn off in Settings, Look.

## Move and resize

Settings, Move and resize. Boxes snap to a grid, screen edges and the middle (hold Alt to place freely). Press Done, Esc or double-click to finish.

## Handy things

Scroll over the speaker or volume slider to change volume. **… → Share card** copies a picture of the current song, with a QR code that opens it. On **Up next**, drag a song to move it.

## Show my song on Discord

Settings, Player, Music. Friends see what you are listening to while it plays. Pausing clears it. The app needs a Discord application ID in `package.json` (`discordAppId`); an ID is public, never add a client secret or token.

## Lower music when others talk

Settings, Player, Music. It reads how loud Discord or TeamSpeak is (nothing is recorded), with sliders for how much to lower and how easily it triggers. Their notification sounds can set it off too.

## Remembered library

Songs, the Newest order, albums and playlists are kept on this PC, so they show straight away. They are checked again in the background, so a change can take one more visit to appear.
