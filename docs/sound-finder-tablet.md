# Sound Finder at the piano

The startup URL selects the view. Rotating the tablet or changing the screen size keeps the same view.

| Address relative to the site | What opens |
| --- | --- |
| `?lab=piano&pianoLens=ear-search` | Original Piano Lab, full Sound Finder controls and compass |
| `sound-finder/` | Grand staff and listening practice with optional touch keys |
| `sound-finder/kiosk/` | Original Piano Lab with four practice tabs, starting in Interval Glow |

## Tablet controls

The kiosk opens in **Interval Glow**, which shows the spacing between notes. The bar at the top starts with four tabs: **Interval Glow**, **Sound Finder**, **Immersion** and **Absolute Pitch**. From 901 to 1100 px wide, and at 560 px and below, they read **Glow**, **Finder**, **Sky** and **Pitch**. At 900 px and below the tabs take a row of their own above the rest of the bar. Next come the current tool's main controls, **Hum**, the MIDI status and the **Menu** button (☰) on the right. Tap **Hum** to turn voice tracking on or off. The menu slides in from the right with the current tool's extra controls, **Visuals**, **Kiosk settings** and **Refresh**. Use **Sound Finder** for ear search over a hidden score, **Immersion** for the live Resonance Sky or **Absolute Pitch** to practice identifying notes by ear. All four tabs share one MIDI connection. All four tools fit one landscape tablet screen (960 px wide and up) without scrolling. To check layout after a change, run `scripts/kiosk-layout-check.mjs` against the dev server; it reports the ring's height, overlapping bar buttons, and whether Play and the first bar show before scrolling.

**Interval Glow** shows the ring of twelve spacings, three short readings (**In time**, **At once**, **Try next**) and all 88 keys along the bottom. The bloom model is under **Menu → Together bloom model**.

**Absolute Pitch** has two cold checks over the same 24 tones. **Cold check · no feedback** shows nothing until the end and is the one saved as **Recent checks on this device**. **Cold check · feedback** shows the note and its color after each answer, and it is not saved to that history.

To keep only Sound Finder visible, open **Sound Finder** and turn on **Menu → Kiosk settings → Sound Finder only**. While it is on, the kiosk opens in Sound Finder. Turn it off in the same place to restore the other tabs. The tabs are hidden while it is on. The browser remembers the choice locally when storage is available. For restrictions outside the site, see [Startup and recovery](#startup-and-recovery).

## Android tablet

I’d use an [11-inch Samsung Galaxy Tab A11+ Wi-Fi, 128 GB](https://www.samsung.com/us/tablets/galaxy-tab-a11-plus/buy/galaxy-tab-a11-plus-128gb-gray-wi-fi-sm-x230nzaixar/) in landscape with an [Anker 332 hub, model A8355](https://www.anker.com/products/a8355). The tablet [supports up to 25 W charging](https://www.samsung.com/us/support/answer/ANS10010195/). A 45 W or 65 W USB-C PD charger leaves headroom for the hub. A USB-C MIDI device needs a data-capable cable.

```text
USB-C PD charger ──────────► PD-IN        ┐
                                          │  Anker 332 ── attached lead ──► Tablet
USB-C MIDI device ─────────► USB-C DATA   ┘
```

If this is the [Kawai CA1000 shown in Kawai’s photos](https://www.kawai.co.uk/products/archive/ca1000/), the piano has round 5-pin MIDI sockets. An existing USB-C MIDI interface goes straight into **USB-C DATA**. If you need an interface, the [CME U2MIDI Pro](https://www.cme-pro.com/u2midi-pro-usb-to-midi-cable/) plugs into a USB-A data port on the same hub. Put its white **TO MIDI OUT** plug into the middle jack on the piano and set the computer selector to **MIDI**. Leave the black plug unplugged. See the [Kawai manual, page 74](https://www.kawai.co.uk/service/ca1200_1000_en.pdf#page=78).

## Startup and recovery

**Try Fully before paying.** The goal is to open only this site at boot, without a subscription or remote management. Fully is untested on this tablet and piano. Only the owner should run this trial or buy a license.

1. **Set up locally.** Finish normal Samsung setup without enrollment. Install [Fully Kiosk Browser & Lockdown](https://play.google.com/store/apps/details?id=de.ozerov.fully) by Fully Factory Kiosk Solutions. PLUS features are free to try with a watermark. Leave Fully Cloud and Remote Admin off. Swipe in from the left and open **Settings → Web Content Settings**. Keep the final slash and star as shown.

   | Field | Value |
   | --- | --- |
   | Start URL | `https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/` |
   | [URL Whitelist](https://www.fully-kiosk.com/docs/en/faq/whitelist) | `https://nathaniel-mahieu.github.io/music-with-no-names/*` |

2. **Test MIDI first.** Open the Start URL online in Fully. Tap **Connect MIDI**, allow access if asked and select the interface under **Menu → Kiosk settings → MIDI input** if needed. With the demo off, play a real key. Look for a visual response while charging. Unplug and reconnect MIDI, then play again.

   If a key fails to register, stop here. Try the same URL and cables in [Chrome](https://developer.chrome.com/blog/web-midi-permission-prompt) to help isolate the problem. Fully uses [Android WebView](https://www.fully-kiosk.com/docs/en/faq/badweb) and needs its own MIDI test.

3. **Check offline practice.** Leave idle reload and automatic data clearing off. Let Fully finish caching the page, scripts and styles online. Turn off Wi-Fi, reopen Fully and tap **Menu → Refresh**. Unplug MIDI, open Sound Finder and tap **Menu → Demo**. This uses simulated notes. Stop the demo, reconnect MIDI and restore Wi-Fi.

4. **Start Fully at boot.** In Fully’s [Settings → Kiosk Mode (PLUS)](https://www.fully-kiosk.com/docs/en/configuration/kiosk-mode), set your own **Kiosk Mode PIN** and keep **Swipe from Left** as the exit gesture. Turn on **Disable Home Button**, **Disable Other Apps** and **Enable Kiosk Mode**. Leave settings, follow the prompts and choose **Fully** as the default Home app.

   [To exit](https://www.fully-kiosk.com/docs/en/faq/exit), pause at the left edge, swipe right and enter your PIN. To end the trial, turn off **Enable Kiosk Mode** in Fully’s settings and follow the prompts.

5. **Restart before buying or mounting.** Leave power and MIDI attached. Check that the kiosk opens in Interval Glow without an unlock, Home and Recents keep you in Fully, the tablet charges and a real key still registers. Try **Change score** to check the Android file picker. Test the PIN exit. Only consider a [one-time Fully PLUS Single license](https://www.fully-kiosk.com/docs/en/legal/fully-plus-license) if the trial works.

**Android limits.** [Android 12 and later](https://www.fully-kiosk.com/docs/en/faq/android12) may still expose Quick Settings or Recents. This setup offers no security guarantee. Fully [cannot bypass Android’s unlock at boot](https://www.fully-kiosk.com/docs/en/faq/screenlock). On a dedicated tablet without personal data, [Samsung’s **Settings → Lock screen and AOD → Screen lock type → None**](https://www.samsung.com/us/support/answer/ANS10001343/), if available, trades device-level screen protection for hands-free startup. The kiosk PIN only controls exit from Fully.

### Recovery

**Missing MIDI.** Sound Finder plays the listening examples. Your instrument supplies the piano sound. If MIDI disappears after boot, try reconnecting it. [LAVA’s compatibility table, note 11](https://lavalink.com/lavasimulcharge/nsync-compatibility/) reports this on a different dock. The Anker pairing still needs a real test.

**Refresh** restarts practice from any tab, in Interval Glow, or in Sound Finder when **Sound Finder only** is on. The kiosk never schedules an automatic reload. Clearing browser data removes the offline copy and saved preferences. The local development server does not install the offline cache.

A fresh session starts with the built-in **Demo piece**, two bars at a time. The bar shows the tabs, **Reveal**, **Hum**, the MIDI status and the menu. **Play phrase to find** sits at the top of the left rail, above the music’s title. It plays the hidden phrase. **Reveal** opens the exact map under the bar and turns into **Close** in the same place. The menu holds **Reset**, **Demo** and Sound Finder’s own **Settings**, which opens a panel with window length, target notes, score staff, hints, **Sound** (**Piano** by default, or **Bright piano**, **Steady harmonics** or **Sine**), volume, tempo, chord gather, **Show found notes on the staff** (off by default) and **Change score**. It is separate from **Kiosk settings**, lower in the same menu.

The left rail shows every bar of the song as a row of chips, with a box around the bars being searched. Found chips fill in and stay grey outside the box. Tap any bar to move the box there and search from it, or use the small dropdown above the bars. Tapping a chip inside the box plays that sound as a hint.

The four hint cards initially say **Play a note to start**. The circle between them shows **Found** or **Not found**, then **All found** when you finish the window. Each find flashes the cards green unless reduced motion is on. In **Progress only**, all four cards say **Hidden** after the first try. Replaying an unfinished phrase keeps the cards hidden and preserves your progress. **Reset** brings back the start prompts and clears the try count.

With **Show found notes on the staff** on, each staff flash also shows the real notes of the chips found in the box. The staff flash needs **Visuals → Staff flash**. Played notes and the staff stay on screen for about 1.6 seconds. An imported single-part MusicXML score can reopen in the same browser tab when storage is available. Keep the original file on the tablet so you can reopen it in a new session.

## Lightning iPhone alternative

On iOS 17.6 or newer, use [MIDIWeb Browser](https://apps.apple.com/us/app/midiweb-browser/id6757226617) for the connected piano. [Safari lacks Web MIDI support](https://caniuse.com/midi). The phone view can also run the demo and touch keys without a cable. For the Kawai and CME setup, replace the Android hub with [Apple’s Lightning to USB 3 Camera Adapter](https://www.apple.com/shop/product/mx5j3am/a/lightning-to-usb-3-camera-adapter) and connect the Lightning charger.

![Kawai CA1000 through the CME cable and Apple adapter](ca1000-lightning.svg)
