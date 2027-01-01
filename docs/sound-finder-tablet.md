# Sound Finder at the piano

The startup URL selects the view. Rotating the tablet or changing the screen size keeps the same view.

| Address relative to the site | What opens |
| --- | --- |
| `?lab=piano&pianoLens=ear-search` | Original Piano Lab, full Sound Finder controls and compass |
| `sound-finder/` | Grand staff and listening practice with optional touch keys |
| `sound-finder/kiosk/` | Original Piano Lab with four practice tabs, starting in Sound Finder |

## Tablet controls

The kiosk always opens in **Sound Finder**. Switch to **Immersion** for the live Resonance Sky, **Absolute Pitch** to practice identifying notes by ear or **Interval Glow** to see the spacing between notes. All four tabs share one MIDI connection.

To keep only Sound Finder visible, open the **Sound Finder** tab and turn on **Settings → Sound Finder only**. Turn it off in the same place to restore the other tabs. The browser remembers the choice locally when storage is available. To restrict access to other apps, use the managed device setup below.

## Android tablet

I’d use an [11-inch Samsung Galaxy Tab A11+ Wi-Fi, 128 GB](https://www.samsung.com/us/tablets/galaxy-tab-a11-plus/buy/galaxy-tab-a11-plus-128gb-gray-wi-fi-sm-x230nzaixar/) in landscape with an [Anker 332 hub, model A8355](https://www.anker.com/products/a8355). The tablet [supports up to 25 W charging](https://www.samsung.com/us/support/answer/ANS10010195/). A 45 W or 65 W USB-C PD charger leaves headroom for the hub. A USB-C MIDI device needs a data-capable cable.

```text
USB-C PD charger ──────────► PD-IN        ┐
                                          │  Anker 332 ── attached lead ──► Tablet
USB-C MIDI device ─────────► USB-C DATA   ┘
```

If this is the [Kawai CA1000 shown in Kawai’s photos](https://www.kawai.co.uk/products/archive/ca1000/), the piano has round 5-pin MIDI sockets. An existing USB-C MIDI interface goes straight into **USB-C DATA**. If you need an interface, the [CME U2MIDI Pro](https://www.cme-pro.com/u2midi-pro-usb-to-midi-cable/) plugs into a USB-A data port on the same hub. Put its white **TO MIDI OUT** plug into the middle jack on the piano and set the computer selector to **MIDI**. Leave the black plug unplugged. See the [Kawai manual, page 74](https://kawaius.com/wp-content/uploads/2019/04/Kawai-CA1000-CA1200-Digital-Piano-Manual.pdf#page=78).

## Startup and recovery

1. Once the new build is published, use the full kiosk address, including the final slash.

   `https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/`

2. For automatic launch, set up the new tablet as a managed dedicated device during its initial setup. [ManageEngine Mobile Device Manager Plus](https://www.manageengine.com/mobile-device-management/free-mobile-device-management-software.html) offers a free edition. Use its [Android Chrome kiosk instructions](https://www.manageengine.com/mobile-device-management/articles/chrome-kiosk-mode.html) to deploy Chrome. Prefer the [Android Enterprise web app kiosk configuration](https://developers.google.com/android/management/policies/dedicated-devices) with the kiosk URL as the full-screen web app and Chrome installed. Keep idle reload and browser-data clearing disabled. If restricting URLs, allow the kiosk path including its worker, and the site's `/music-with-no-names/assets/` files. If you want **Change score**, allow the Android document picker.
3. Open the published kiosk online in the managed browser. Tap **Connect MIDI** and [allow MIDI access in Chrome](https://developer.chrome.com/blog/web-midi-permission-prompt). If several inputs appear, choose your interface under **Settings → MIDI input**. Sound Finder plays the listening examples. Your instrument supplies the piano sound. Tap **Show visual demo** to watch the compass respond without a MIDI device.
4. Before mounting, reboot with the power and MIDI leads attached. Confirm the site opens without waiting for an unlock, the tablet charges and playing a note produces visual feedback. Also try unplugging and reconnecting MIDI. The exact Anker/tablet pairing needs a hardware test. [LAVA's compatibility table, note 11](https://lavalink.com/lavasimulcharge/nsync-compatibility/) reports that the same tablet sometimes requires reconnection on a different dock after boot.
5. Allow the GitHub Pages build to finish saving the kiosk page, scripts and styles during the online visit. Turn off Wi-Fi, tap **Refresh** and try **Show visual demo** again. Clearing browser data removes the offline copy and saved preferences. The local development server does not install the offline cache.

**Refresh** restarts practice in Sound Finder from any tab. The kiosk never schedules an automatic reload. A fresh session starts with Orbit Study. An imported single-part MusicXML score can reopen in the same browser tab when storage is available. Keep the original file on the tablet so you can reopen it in a new session.

## Lightning iPhone alternative

On iOS 17.6 or newer, use [MIDIWeb Browser](https://apps.apple.com/us/app/midiweb-browser/id6757226617) for the connected piano. [Safari lacks Web MIDI support](https://caniuse.com/midi). The phone view can also run the demo and touch keys without a cable. For the Kawai and CME setup, replace the Android hub with [Apple’s Lightning to USB 3 Camera Adapter](https://www.apple.com/shop/product/mx5j3am/a/lightning-to-usb-3-camera-adapter) and connect the Lightning charger.

![Kawai CA1000 through the CME cable and Apple adapter](ca1000-lightning.svg)
