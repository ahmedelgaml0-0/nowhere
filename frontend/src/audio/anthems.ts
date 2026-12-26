export interface Anthem {
  title: string
  credit: string
}

// The clips live in public/anthems, named after the country's id: EG → EG.mp3.
// Each one is already cut to the part worth hearing, so the player simply plays it from start to end.
// Only recordings that are free to use, checked one by one. A country that isn't here stays silent.
export const ANTHEMS: Partial<Record<string, Anthem>> = {
  // Public domain: https://commons.wikimedia.org/wiki/File:Bilady,_Bilady,_Bilady.ogg
  // Cut from 3.42 to 29.1 s: skips a faint drum roll, ends when the second chorus has rung out.
  EG: {
    title: 'Bilady, Bilady, Bilady',
    credit: 'Sayed Darwish, 1923. Performed by the United States Navy Band.',
  },
}
