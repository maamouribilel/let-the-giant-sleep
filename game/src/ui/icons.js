// Little stitched signs for the troubles, the bed and the logbook, as SVG line drawings on a 24 by 24 square.
const drawings = {
  milk: 'M8 9 L8 20 L16 20 L16 9 L14 6 L14 3 L10 3 L10 6 Z M8 13 L16 13',
  dandelion: 'M12 22 L12 11 M12 11 L12 3 M12 11 L5 7 M12 11 L19 7 M12 11 L5 13 M12 11 L19 13 M12 11 L8 4 M12 11 L16 4',
  foot: 'M9 21 C5 21 6 16 7 13 C8 10 7 8 8 7 C11 5 16 7 16 11 C16 14 14 15 14 18 C14 20 12 21 9 21 M8 3.6 L8 3.7 M11.4 2.6 L11.4 2.7 M14.6 3.4 L14.6 3.5 M17.4 5.4 L17.4 5.5',
  sheep: 'M7 10 C4 10 4 15 7 15 C8 18 15 18 16 15 C20 15 20 10 16.5 10 C15 6 8 6 7 10 M9 17 L9 21 M14 17 L14 21 M18 11 L21 13',
  clock: 'M12 6 A7 7 0 1 0 12.01 6 M12 9 L12 13 L15 14.5 M5 5 L8 3 M19 5 L16 3 M7 19 L5 22 M17 19 L19 22',
  moon: 'M16 3 A9.5 9.5 0 1 0 21 15 A8 8 0 0 1 16 3 Z',
  pin: 'M12 21 L12 12 M12 12 A4.5 4.5 0 1 0 11.99 12 Z',
  letter: 'M3 6 L21 6 L21 19 L3 19 Z M3 6.5 L12 13.5 L21 6.5',
  button: 'M12 3 A9 9 0 1 0 12.01 3 M9.4 9.4 L9.4 9.5 M14.6 9.4 L14.6 9.5 M9.4 14.6 L9.4 14.7 M14.6 14.6 L14.6 14.7',
  lamp: 'M12 3 A5.4 5.4 0 1 0 12.01 3 M8 21 L16 21 M10 21 L10 14 M14 21 L14 14',
  flag: 'M6 21.5 L6 3 L19 7 L6 11.5',
  sheet: 'M12 22 L12 2 M4.5 5 L19.5 5 M6 5 C4 10 4 13 6 17 C10 15 14 15 18 17 C20 13 20 10 18 5',
  tyres: 'M12 3 A9 9 0 1 0 12.01 3 M12 7.5 A4.5 4.5 0 1 0 12.01 7.5 M12 7.5 L12 3 M12 16.5 L12 21 M7.5 12 L3 12 M16.5 12 L21 12',
  springs: 'M6 3.5 L18 3.5 M6 20.5 L18 20.5 M8 3.5 L16 7.7 L8 12 L16 16.2 L8 20.5',
  socks: 'M9 3 L15 3 L15 12 C15 14 14 15 12.5 16 L8 19.5 C5 21.5 2.5 18 5 16 L9 12.5 Z M9 6.5 L15 6.5',
  butter: 'M12 6 A6 6 0 1 0 12.01 6 M12 10 A2 2 0 1 0 12.01 10 M3 21 L21 21 M12 6 L12 2.5 M7.8 7.8 L5.5 5.5 M16.2 7.8 L18.5 5.5',
  seed: 'M12 22 L12 11 M12 11 L4 8 M12 11 L20 8 M12 11 L7 4 M12 11 L17 4 M12 11 L12 2.5 M10.8 22 L13.2 22',
  nightcap: 'M4 18 C4 10 8 4 15 4 C19 4 21 7 20.5 11 M4 18 L16 18 C16 12 15 9 15 4 M4 18 L4 21 L16 21 L16 18 M20.5 11 A1.6 1.6 0 1 0 20.5 14.2 A1.6 1.6 0 1 0 20.5 11',
  down: 'M5 20 C7 10 12 4.5 20 4 C20.5 11 16 15.5 8 16 M5 20 L14 10 M10.5 13.5 L10 9.5 M12.5 11.5 L16.5 11',
};

/** The same drawing for a canvas. */
export const iconPath = (name) => new Path2D(drawings[name]);
export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${drawings[name]}"/></svg>`;
