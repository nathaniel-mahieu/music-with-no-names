import { parseMidiMessage } from "./piano-model.ts";

const RELEASE_TAIL_MS = 420;

type Channel = { held: Set<number>; sustained: Set<number>; pedal: boolean };

/** Pitches the selected MIDI instrument may still be sounding into the mic. */
export function createHumMidiBackground() {
  const channels = new Map<number, Channel>();
  const released = new Map<number, number>();
  const channelState = (id: number) => {
    let channel = channels.get(id);
    if (!channel) {
      channel = { held: new Set(), sustained: new Set(), pedal: false };
      channels.set(id, channel);
    }
    return channel;
  };

  function receive(data: Uint8Array, now: number) {
    if (data.length < 3) return;
    const message = parseMidiMessage(data);
    if (message.type === "other") {
      if ((data[0] & 0xf0) !== 0xb0) return;
      const channel = channels.get(data[0] & 0x0f);
      if (!channel) return;
      if (data[1] === 120 || data[1] === 123) {
        for (const note of [...channel.held, ...channel.sustained]) released.set(note, now + RELEASE_TAIL_MS);
        channel.held.clear();
        channel.sustained.clear();
      } else if (data[1] === 121) {
        for (const note of channel.sustained) released.set(note, now + RELEASE_TAIL_MS);
        channel.sustained.clear();
        channel.pedal = false;
      }
      return;
    }

    const channel = channelState(message.channel);
    if (message.type === "sustain") {
      channel.pedal = message.down;
      if (!message.down) {
        for (const note of channel.sustained) released.set(note, now + RELEASE_TAIL_MS);
        channel.sustained.clear();
      }
    } else if (message.note <= 127) {
      const note = message.note;
      if (message.type === "note-on") {
        channel.held.add(note);
        channel.sustained.delete(note);
        released.delete(note);
      } else if (channel.held.delete(note)) {
        if (channel.pedal) channel.sustained.add(note);
        else released.set(note, now + RELEASE_TAIL_MS);
      }
    }
  }

  function sounding(now: number) {
    const notes = new Set<number>();
    for (const [note, expires] of released) {
      if (expires > now) notes.add(note);
      else released.delete(note);
    }
    // The detector gives the end of the list priority when many notes overlap.
    for (const channel of channels.values()) {
      for (const note of channel.sustained) notes.add(note);
      for (const note of channel.held) {
        notes.delete(note);
        notes.add(note);
      }
    }
    return [...notes];
  }

  return { receive, sounding, clear() { channels.clear(); released.clear(); } };
}
