export const PORTRAITS: Record<string, string> = {
  rudeus: './assets/portraits/rudeus.jpg',
  roxy: './assets/portraits/roxy.jpg',
  eris: './assets/portraits/eris.jpg',
  sylphie: './assets/portraits/sylphie.jpg',
  fitz: './assets/portraits/sylphie.jpg',
  paul: './assets/portraits/paul.jpg',
  ruijerd: './assets/portraits/ruijerd.jpg',
  nanahoshi: './assets/portraits/nanahoshi.jpg',
  zanoba: './assets/portraits/zanoba.jpg',
  orsted: './assets/portraits/orsted.jpg',
};

export function getPortrait(speakerId: string): string | undefined {
  const key = speakerId.toLowerCase().trim();
  if (key === 'narrator' || key === 'system') return undefined;
  return PORTRAITS[key];
}
