export interface Anthem {
  title: string
  composer: string
}

// The clips live in public/anthems, named after the country's id: EG → EG.mp3.
// Each one is already cut to the part worth hearing, so the player simply plays it from start to end.
// Where they come from and how they were cut: scripts/anthem-sources.json.
// Only recordings and melodies that are free to use, checked one by one. A country that isn't here stays silent.
export const ANTHEMS: Partial<Record<string, Anthem>> = {
  AR: { title: 'Himno Nacional Argentino', composer: 'Blas Parera' },
  BR: { title: 'Hino Nacional Brasileiro', composer: 'Francisco Manuel da Silva' },
  DE: { title: 'Lied der Deutschen', composer: 'Joseph Haydn' },
  EG: { title: 'Bilady, Bilady, Bilady', composer: 'Sayed Darwish' },
  FR: { title: 'La Marseillaise', composer: 'Claude Joseph Rouget de Lisle' },
  GB: { title: 'God Save the King', composer: 'an unknown composer' },
  GR: { title: 'Hymn to Liberty', composer: 'Nikolaos Mantzaros' },
  IN: { title: 'Jana Gana Mana', composer: 'Rabindranath Tagore' },
  IT: { title: 'Il Canto degli Italiani', composer: 'Michele Novaro' },
  JP: { title: 'Kimigayo', composer: 'Yoshiisa Oku and Akimori Hayashi' },
  RU: { title: 'State Anthem of the Russian Federation', composer: 'Alexander Alexandrov' },
  US: { title: 'The Star-Spangled Banner', composer: 'John Stafford Smith' },
}
