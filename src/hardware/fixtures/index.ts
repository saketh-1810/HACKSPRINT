import chr2470 from './chr2_470nm.json';
import chrimsonr590 from './chrimsonr_590nm.json';
import pbm630 from './pbm_630nm.json';
import offPeakFlatline from './off_peak_flatline.json';
import highHzRolloff from './high_hz_rolloff.json';
import type { TelemetryPacket } from '../../domain/types';

export interface HilFixtureEntry {
  id: string;
  title: string;
  description: string;
  packet: TelemetryPacket;
}

export const HIL_FIXTURES: HilFixtureEntry[] = [
  {
    id: 'chr2_470nm',
    title: 'Blue Light (470 nm)',
    description: 'Normal blue LED flash with a slight real-world delay and dimming.',
    packet: chr2470 as TelemetryPacket,
  },
  {
    id: 'chrimsonr_590nm',
    title: 'Amber Light (590 nm)',
    description: 'Normal warm amber LED flash measured at 20 flashes per second.',
    packet: chrimsonr590 as TelemetryPacket,
  },
  {
    id: 'pbm_630nm',
    title: 'Red / PBM Light (630 nm)',
    description: 'Bright red flash in the PBM zone — light is present, but does not trigger the eye sensor.',
    packet: pbm630 as TelemetryPacket,
  },
  {
    id: 'off_peak_flatline',
    title: 'Wrong Color Test (660 nm)',
    description: 'Shows that a bright light of the wrong color produces almost no sensor response.',
    packet: offPeakFlatline as TelemetryPacket,
  },
  {
    id: 'high_hz_rolloff',
    title: 'Too Fast Test (80 Hz)',
    description: 'Very rapid blinking causes the LED to dim, blur together, and wobble in timing.',
    packet: highHzRolloff as TelemetryPacket,
  },
];

export function getFixtureById(id: string): HilFixtureEntry {
  return HIL_FIXTURES.find((f) => f.id === id) ?? HIL_FIXTURES[0];
}
