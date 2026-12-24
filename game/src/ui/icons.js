// Little stitched signs for the troubles, as SVG line drawings on a 24 by 24 square.
const drawings = {
  milk: 'M8 9 L8 20 L16 20 L16 9 L14 6 L14 3 L10 3 L10 6 Z M8 13 L16 13',
  dandelion: 'M12 22 L12 11 M12 11 L12 3 M12 11 L5 7 M12 11 L19 7 M12 11 L5 13 M12 11 L19 13 M12 11 L8 4 M12 11 L16 4',
  foot: 'M9 21 C5 21 6 16 7 13 C8 10 7 8 8 7 C11 5 16 7 16 11 C16 14 14 15 14 18 C14 20 12 21 9 21 M8 3.6 L8 3.7 M11.4 2.6 L11.4 2.7 M14.6 3.4 L14.6 3.5 M17.4 5.4 L17.4 5.5',
  sheep: 'M7 10 C4 10 4 15 7 15 C8 18 15 18 16 15 C20 15 20 10 16.5 10 C15 6 8 6 7 10 M9 17 L9 21 M14 17 L14 21 M18 11 L21 13',
  clock: 'M12 6 A7 7 0 1 0 12.01 6 M12 9 L12 13 L15 14.5 M5 5 L8 3 M19 5 L16 3 M7 19 L5 22 M17 19 L19 22',
  moon: 'M16 3 A9.5 9.5 0 1 0 21 15 A8 8 0 0 1 16 3 Z',
  pin: 'M12 21 L12 12 M12 12 A4.5 4.5 0 1 0 11.99 12 Z',
};

export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${drawings[name]}"/></svg>`;
