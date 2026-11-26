/** Common strumming patterns offered in the editor, keyed by time signature. */
export interface StrumPreset {
  name: string;
  pattern: string;
  timeSignature: string;
}

export const STRUM_PRESETS: StrumPreset[] = [
  { name: 'Folk / pop (Old Faithful)', pattern: 'D - D U - U D U', timeSignature: '4/4' },
  { name: 'Steady eighths', pattern: 'D U D U D U D U', timeSignature: '4/4' },
  { name: 'Quarter downs', pattern: 'D D D D', timeSignature: '4/4' },
  { name: 'Backbeat chuck', pattern: 'D - X U - U X U', timeSignature: '4/4' },
  { name: 'Boom-chuck (country)', pattern: 'B D B D', timeSignature: '4/4' },
  { name: 'Reggae offbeat', pattern: '- U - U - U - U', timeSignature: '4/4' },
  { name: 'Island (ukulele)', pattern: 'D - D U X U D U', timeSignature: '4/4' },
  { name: 'Sixteenth groove', pattern: '>D - D U - U D U D - D U - U D U', timeSignature: '4/4' },
  { name: 'Shuffle', pattern: 'D - U D - U D - U D - U', timeSignature: '4/4' },
  { name: 'Waltz', pattern: '>D - D U D U', timeSignature: '3/4' },
  { name: 'Waltz (bass first)', pattern: 'B D D', timeSignature: '3/4' },
  { name: 'March', pattern: 'D U D U', timeSignature: '2/4' },
  { name: 'Lilting 6/8', pattern: '>D - D U D U', timeSignature: '6/8' },
  { name: '6/8 rock', pattern: '>D - U >D - U', timeSignature: '6/8' },
  { name: '12/8 slow blues', pattern: '>D - U D - U >D - U D - U', timeSignature: '12/8' },
];

export function presetsFor(timeSignature: string | undefined): StrumPreset[] {
  const ts = timeSignature?.trim() || '4/4';
  return STRUM_PRESETS.filter((p) => p.timeSignature === ts);
}
