/* MusicManager.js — Faithful Or Fickle v12.30 streaming-catalogue music system.
 * Music by Douglas P. Stoothoff. 32 instrumental tracks bundled in assets/music/
 * (short asset names; canonical catalogue serials, verified release numerals,
 * album diacritics, and streaming links cross-indexed 32/32 against
 * DPS_MUSIC_MASTER.txt, Desktop masters SHA-256, and live oEmbed).
 *
 * House display standard (MUSIC_CONVERSION_PLAYBOOK):
 *   <title>  #<catalogue>  [<ROMAN>] <α/β/γ>
 * Plain classic script (<script defer>): exposes window.MusicManager and
 * window.MUSIC_DATABASE. Supersedes legacy per-era ambient themes so tracks
 * never overlap or desync.
 */
(function () {
  'use strict';

  // Artist-page fallbacks ONLY for the two SoundCloud-first tracks whose
  // per-track Spotify/Tidal/Amazon/Apple pages aren't published yet
  // (master rows 1100 & 1101A carried copy-pasted links from older DBs).
  const A_TIDAL = 'https://tidal.com/browse/artist/39373477';
  const A_APPLE = 'https://music.apple.com/us/artist/doug-stoothoff/1687430940';
  const A_AMAZON = 'https://music.amazon.com/artists/B0C4YK678Y/douglas-p-stoothoff';

  const MUSIC_DATABASE = {
    'title': {
      title: 'The Turn Of The Screw', catalogue: '1101', release: 532, album: 'Milostivъ / Milostivŭ',
      urls: { spotify: '', soundcloud: 'https://soundcloud.com/doug-stoothoff/the-turn-of-the-screw', tidal: A_TIDAL, amazon: A_AMAZON, apple: A_APPLE },
      file: 'assets/music/titlebgm.mp3'
    },
    'hiscore': {
      title: 'Encomium Uxoribus - The Quotidian Reality Of Love', catalogue: '0851A', release: '281A', album: 'Ḫamišešrā',
      urls: { spotify: 'https://open.spotify.com/track/4VQgWJGZRE8QIkwNnlRiGE', soundcloud: 'https://soundcloud.com/doug-stoothoff/encomium-uxoribus-the-quotidian-reality-of-love-loudness-fix-alpha', tidal: 'http://www.tidal.com/track/405831549', amazon: 'https://www.amazon.com/dp/B0DQGT6R52?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/encomium-uxoribus-the-quotidian-reality-of-love/1785621266?i=1785621267&app=music&ls=1' },
      file: 'assets/music/hiscore.mp3'
    },
    'bgm01': {
      title: "Fortunato's Hope", catalogue: '1100', release: 531, album: 'Milostivъ / Milostivŭ',
      urls: { spotify: '', soundcloud: 'https://soundcloud.com/doug-stoothoff/fortunatos-hope', tidal: A_TIDAL, amazon: A_AMAZON, apple: A_APPLE },
      file: 'assets/music/bgm01.mp3'
    },
    'bgm02': {
      title: 'Rumbling Cave', catalogue: '0946', release: 376, album: 'ŠeššEšrā',
      urls: { spotify: 'https://open.spotify.com/track/1FruN0xwrBLnnguvk7A0qc', soundcloud: 'https://soundcloud.com/doug-stoothoff/rumbling-cave-submission-for-weekly-note-composing-jam-2-for-itchio-hosted-by-emscottish-electro-final', tidal: 'http://www.tidal.com/track/414224718', amazon: 'https://www.amazon.com/dp/B0DV91G6ZB?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/rumbling-cave-submission-for-weekly-note-composing/1793386534?i=1793386535&app=music&ls=1' },
      file: 'assets/music/bgm02.mp3'
    },
    'bgm03': {
      title: 'The Death Knight (01 - Wandering The Aubergine Threads Of Madness)', catalogue: '0917', release: 347, album: 'ŠalāšEšrā',
      urls: { spotify: 'https://open.spotify.com/track/3HlVHybvLzP79uxUpEUjkA', soundcloud: 'https://soundcloud.com/doug-stoothoff/the-death-knight-01-wandering-the-aubergine-threads-of-madness-impressions-comp-jam-1-hosted-by-kaleoverlord-itchio', tidal: 'http://www.tidal.com/track/394919626', amazon: 'https://www.amazon.com/dp/B0DKJZMFCS?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/the-death-knight-01-wandering-the-aubergine/1775698184?i=1775698185&app=music&ls=1' },
      file: 'assets/music/bgm03.mp3'
    },
    'bgm04': {
      title: 'Readmittance To Polite Society (Alpha Remaster)', catalogue: '0617A', release: '43A', album: 'ŠeššEšrā',
      urls: { spotify: 'https://open.spotify.com/track/0fgZbbhfzr7vRYaW8QDEiR', soundcloud: 'https://soundcloud.com/doug-stoothoff/readmittance-to-polite-society-alpha-remaster', tidal: 'http://www.tidal.com/track/414532633', amazon: 'https://www.amazon.com/dp/B0DVCGF6CK?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/readmittance-to-polite-society-alpha-remaster/1793747269?i=1793747270&app=music&ls=1' },
      file: 'assets/music/bgm04.mp3'
    },
    'bgm05': {
      title: 'Fat Bard Contortions (Alpha Remaster)', catalogue: '0674A', release: '102A', album: 'Ḫamišešrā',
      urls: { spotify: 'https://open.spotify.com/track/3XSsChbARc2ubB4pUscAru', soundcloud: 'https://soundcloud.com/doug-stoothoff/fat-bard-contortions-alpha-remaster', tidal: 'http://www.tidal.com/track/404526798', amazon: 'https://www.amazon.com/dp/B0DPW6W599?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/fat-bard-contortions-alpha-remaster/1784751072?i=1784751073&app=music&ls=1' },
      file: 'assets/music/bgm05.mp3'
    },
    'bgm06': {
      title: 'Axis Of Prestige', catalogue: '0907', release: 337, album: 'ŠinEšrā',
      urls: { spotify: 'https://open.spotify.com/track/1m8W64gfIFG7t7CSrLnw1D', soundcloud: 'https://soundcloud.com/doug-stoothoff/axis-of-prestige', tidal: 'http://www.tidal.com/track/389421947', amazon: 'https://www.amazon.com/dp/B0DHX93FDW?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/axis-of-prestige/1773898157?i=1773898401&app=music&ls=1' },
      file: 'assets/music/bgm06.mp3'
    },
    'bgm07': {
      title: 'Platypus (Alpha Remaster)', catalogue: '0810A', release: '239A', album: 'Strastьnъ / Strastĭnŭ',
      urls: { spotify: 'https://open.spotify.com/track/1436NwAXQFPXIxIL6Za1E3', soundcloud: 'https://soundcloud.com/doug-stoothoff/platypus-alpha-remaster', tidal: 'http://www.tidal.com/track/483871684', amazon: 'https://www.amazon.com/dp/B0GBFNB871?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/platypus-alpha-remaster/1863247843?i=1863247844&app=music&ls=1' },
      file: 'assets/music/bgm07.mp3'
    },
    'bgm08': {
      title: 'Given The Stigma Of Sociopathy', catalogue: '0835', release: 265, album: 'SexDeka',
      urls: { spotify: 'https://open.spotify.com/track/4DAqeNmYeorPqNWRNG4Jv5', soundcloud: 'https://soundcloud.com/doug-stoothoff/given-the-stigma-of-sociopathy', tidal: 'http://www.tidal.com/track/352464976', amazon: 'https://www.amazon.com/dp/B0CYP4YQBS?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/given-the-stigma-of-sociopathy/1737146940?i=1737146950&app=music&ls=1' },
      file: 'assets/music/bgm08.mp3'
    },
    'bgm09': {
      title: 'How To Stop The Bedrotting', catalogue: '0846', release: 276, album: 'SepteDeka',
      urls: { spotify: 'https://open.spotify.com/track/3xgflFrJJr0xwKTllv53UW', soundcloud: 'https://soundcloud.com/doug-stoothoff/how-to-stop-the-bedrotting', tidal: 'http://www.tidal.com/track/355365501', amazon: 'https://www.amazon.com/dp/B0CZK5CH2Z?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/how-to-stop-the-bedrotting/1738851409?i=1738851410&app=music&ls=1' },
      file: 'assets/music/bgm09.mp3'
    },
    'bgm10': {
      title: 'Angst Nearing The Ides', catalogue: '0833', release: 263, album: 'SexDeka',
      urls: { spotify: 'https://open.spotify.com/track/11HRYfQ6pD6S1EBQrFBeMJ', soundcloud: 'https://soundcloud.com/doug-stoothoff/angst-nearing-the-ides', tidal: 'http://www.tidal.com/track/351612381', amazon: 'https://www.amazon.com/dp/B0CYP68VXK?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/angst-nearing-the-ides/1735664149?i=1735664150&app=music&ls=1' },
      file: 'assets/music/bgm10.mp3'
    },
    'bgm11': {
      title: 'Spiritual Candy Bar', catalogue: '0793', release: 222, album: 'QuattuorDeka',
      urls: { spotify: 'https://open.spotify.com/track/0ZLT8OLIfUifxkwE2uHmVX', soundcloud: 'https://soundcloud.com/doug-stoothoff/spiritual-candy-bar', tidal: 'http://www.tidal.com/track/339749860', amazon: 'https://music.amazon.com/albums/B0CS666L35/?trackAsin=B0CS623TCM&do=play&ref=dm_ff_featurefm', apple: 'https://geo.music.apple.com/us/album/spiritual-candy-bar/1725687357?i=1725687358&app=music&ls=1' },
      file: 'assets/music/bgm11.mp3'
    },
    'bgm12': {
      title: 'Liquid Metallic Hydrogen', catalogue: '0795', release: 224, album: 'QuattuorDeka',
      urls: { spotify: 'https://open.spotify.com/track/1JDgDvRtUO4yVBv8rILm7h', soundcloud: 'https://soundcloud.com/doug-stoothoff/liquid-metallic-hydrogen', tidal: 'http://www.tidal.com/track/339993018', amazon: 'https://music.amazon.com/albums/B0CSBHJC5H/?trackAsin=B0CSBG6T2Y&do=play&ref=dm_ff_featurefm', apple: 'https://geo.music.apple.com/us/album/liquid-metallic-hydrogen/1725927785?i=1725927786&app=music&ls=1' },
      file: 'assets/music/bgm12.mp3'
    },
    'bgm13': {
      title: 'Xuberance 5', catalogue: '0800', release: 229, album: 'QuattuorDeka',
      urls: { spotify: 'https://open.spotify.com/track/0VRawFd7Dfk50btwGnT2my', soundcloud: 'https://soundcloud.com/doug-stoothoff/xuberance-5', tidal: 'http://www.tidal.com/track/341328984', amazon: 'https://music.amazon.com/albums/B0CT8VF57G/?trackAsin=B0CT8Y8MH7&do=play&ref=dm_ff_featurefm', apple: 'https://geo.music.apple.com/us/album/xuberance-5/1727471518?i=1727471519&app=music&ls=1' },
      file: 'assets/music/bgm13.mp3'
    },
    'bgm14': {
      title: 'I Believe You Promised Me Unpleasantness (Alpha Remaster)', catalogue: '0586A', release: '13A', album: 'Věrьnъ / Vernu',
      urls: { spotify: 'https://open.spotify.com/track/5uMMbuQvZypVAH0QCYXOCy', soundcloud: 'https://soundcloud.com/doug-stoothoff/i-believe-you-promised-me-unpleasantness-alpha-remaster', tidal: 'http://www.tidal.com/track/445277328', amazon: 'https://www.amazon.com/dp/B0FDJH1PWS?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/i-believe-you-promised-me-unpleasantness-alpha-remaster/1821373058?i=1821373059&app=music&ls=1' },
      file: 'assets/music/bgm14.mp3'
    },
    'bgm15': {
      title: 'Just Your Little Hypnagogia (Alpha Remaster)', catalogue: '0813A', release: '242A', album: 'Tišēešrā',
      urls: { spotify: 'https://open.spotify.com/track/36sX11ErnXBc5bcouKhwYm', soundcloud: 'https://soundcloud.com/doug-stoothoff/just-your-little-hypnagogia-alpha', tidal: 'http://www.tidal.com/track/433955322', amazon: 'https://www.amazon.com/dp/B0F7G2KW27?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/just-your-little-hypnagogia-alpha-remaster/1812628122?i=1812628289&app=music&ls=1' },
      file: 'assets/music/bgm15.mp3'
    },
    'bgm16': {
      title: "Oh That's Really Not Good", catalogue: '1082', release: 512, album: 'Strastьnъ / Strastĭnŭ',
      urls: { spotify: 'https://open.spotify.com/track/4DJ9ambpTPFYCm58hUtnZA', soundcloud: 'https://soundcloud.com/doug-stoothoff/oh-thats-really-not-good', tidal: 'http://www.tidal.com/track/488336122', amazon: 'https://www.amazon.com/dp/B0GFTSL8HR?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/oh-thats-really-not-good/1867696765?i=1867696768&app=music&ls=1' },
      file: 'assets/music/bgm16.mp3'
    },
    'bgm17': {
      title: 'Biáng', catalogue: '0908', release: 338, album: 'ŠinEšrā',
      urls: { spotify: 'https://open.spotify.com/track/0muxoShsjO8gtGcoqdAf26', soundcloud: 'https://soundcloud.com/doug-stoothoff/itchio-submission-pixceles-minecraft-project-2024-october', tidal: 'http://www.tidal.com/track/390543647', amazon: 'https://www.amazon.com/dp/B0DJB784VF?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/bi%C3%A1ng-forest-hills-biome-itch-io-submission-pixceles/1773898157?i=1773898402&app=music&ls=1' },
      file: 'assets/music/bgm17.mp3'
    },
    'bgm18': {
      title: 'Gloomtide Abyssal', catalogue: '0983', release: 413, album: 'Тврьдо / Tvirdo',
      urls: { spotify: 'https://open.spotify.com/track/0S9VWRdzGPyZxlWq2mmFzK', soundcloud: 'https://soundcloud.com/doug-stoothoff/gloomtide-abyssal', tidal: 'http://www.tidal.com/track/435167261', amazon: 'https://www.amazon.com/dp/B0F88J1TQ3?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/gloomtide-abyssal-submission-for-weekly-note-composing/1813691819?i=1813691820&app=music&ls=1' },
      file: 'assets/music/bgm18.mp3'
    },
    'bgm19': {
      title: 'A Shiny Non-Euclidean Sarabande', catalogue: '1009', release: 439, album: 'Blagъ / Blagu',
      urls: { spotify: 'https://open.spotify.com/track/5WbKFK1rO5wlJ6mMi1mvhY', soundcloud: 'https://soundcloud.com/doug-stoothoff/a-shiny-non-euclidean-sarabande', tidal: 'http://www.tidal.com/track/450622155', amazon: 'https://www.amazon.com/dp/B0FK4PZHJH?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/a-shiny-non-euclidean-sarabande-submission-for/1829552156?i=1829552158&app=music&ls=1' },
      file: 'assets/music/bgm19.mp3'
    },
    'bgm20': {
      title: "Quagmire's Gnomic Rivulet", catalogue: '0987', release: 417, album: 'Тврьдо / Tvirdo',
      urls: { spotify: 'https://open.spotify.com/track/2GCXC578Um4OIFgMJtu1kP', soundcloud: 'https://soundcloud.com/doug-stoothoff/quagmires-gnomic-rivulet', tidal: 'http://www.tidal.com/track/437846988', amazon: 'https://www.amazon.com/dp/B0F9T69K84?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/quagmires-gnomic-rivulet-submission-for-weekly-note/1818264785?i=1818265065&app=music&ls=1' },
      file: 'assets/music/bgm20.mp3'
    },
    'bgm21': {
      title: 'Whimsy Number 7 (Bartókian Whimsy)', catalogue: '1013', release: 443, album: 'Mъdrъ / Mudru',
      urls: { spotify: 'https://open.spotify.com/track/73fG1x7cuxpRsjIhNVwJL5', soundcloud: 'https://soundcloud.com/doug-stoothoff/whimsy-number-7', tidal: 'http://www.tidal.com/track/453572290', amazon: 'https://www.amazon.com/dp/B0FM27Z7NZ?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/whimsy-number-7-bart%C3%B3kian-whimsy/1832879280?i=1832879281&app=music&ls=1' },
      file: 'assets/music/bgm21.mp3'
    },
    'bgm22': {
      title: 'Venetian Blind Blues', catalogue: '1007', release: 437, album: 'Blagъ / Blagu',
      urls: { spotify: 'https://open.spotify.com/track/1ZUSm8HKOxjaTQFGm3kE9z', soundcloud: 'https://soundcloud.com/doug-stoothoff/venetian-blind-blues', tidal: 'http://www.tidal.com/track/450400959', amazon: 'https://www.amazon.com/dp/B0FK1YSMHF?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/venetian-blind-blues-submission-for-wncj26-hosted-by/1829177295?i=1829177296&app=music&ls=1' },
      file: 'assets/music/bgm22.mp3'
    },
    'bgm23': {
      title: 'Sylvan Beard-Wisp Serenade', catalogue: '0979', release: 409, album: 'Tišēešrā',
      urls: { spotify: 'https://open.spotify.com/track/4eLasuvgY5VSjC6T0Ie1bW', soundcloud: 'https://soundcloud.com/doug-stoothoff/sylvan-beard-wisp-serenade-submission-for-broken-telephone-6-jam-hosted-by-cjee246-for-itchio-april-2025', tidal: 'http://www.tidal.com/track/433955318', amazon: 'https://www.amazon.com/dp/B0F6YBCDSF?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/sylvan-beard-wisp-serenade-submission-for-broken-telephone/1811630978?i=1811630979&app=music&ls=1' },
      file: 'assets/music/bgm23.mp3'
    },
    'bgm24': {
      title: 'Walk Away As Fast As One', catalogue: '0608', release: 35, album: 'Rhombus',
      urls: { spotify: 'https://open.spotify.com/track/72c3NJNPkcus8PEbItmgHH', soundcloud: 'https://soundcloud.com/doug-stoothoff/walk-away-as-fast-as-one', tidal: 'http://www.tidal.com/track/297952860', amazon: 'https://www.amazon.com/dp/B0C6X1FKP8?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/walk-away-as-fast-as-one/1690714542?i=1690714543&app=music&ls=1' },
      file: 'assets/music/bgm24.mp3'
    },
    'bgm25': {
      title: "Akrasia's A Bitch And Then", catalogue: '0990', release: 419, album: 'Тврьдо / Tvirdo',
      urls: { spotify: 'https://open.spotify.com/track/2q61a9T0WyHs6CsviFjlq1', soundcloud: 'https://soundcloud.com/doug-stoothoff/akrasias-a-bitch-and-then', tidal: 'http://www.tidal.com/track/439486868', amazon: 'https://www.amazon.com/dp/B0FBLN1NG3?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/akrasias-a-bitch-and-then/1818264785?i=1818265068&app=music&ls=1' },
      file: 'assets/music/bgm25.mp3'
    },
    'bgm26': {
      title: 'Aššur-Nāṣir-Apli, Cruelest Of The Cruel', catalogue: '0981', release: 411, album: 'Tišēešrā',
      urls: { spotify: 'https://open.spotify.com/track/5IOPOudEHmjvTEal5BTnOI', soundcloud: 'https://soundcloud.com/doug-stoothoff/assur-nasir-apli-cruelest-of-the-cruel', tidal: 'http://www.tidal.com/track/433955325', amazon: 'https://www.amazon.com/dp/B0F7H763M7?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/a%C5%A1%C5%A1ur-n%C4%81%E1%B9%A3ir-apli-cruelest-of-the-cruel/1812616233?i=1812616234&app=music&ls=1' },
      file: 'assets/music/bgm26.mp3'
    },
    'bgm27': {
      title: 'Eternal Canticle Of The Guardians', catalogue: '1053', release: 483, album: 'Naděžnъ',
      urls: { spotify: 'https://open.spotify.com/track/78nunkCkRUcp5dnpra8QTR', soundcloud: 'https://soundcloud.com/doug-stoothoff/eternal-canticle-of-the-guardians', tidal: 'https://tidal.com/album/467952455/track/467952456', amazon: 'https://www.amazon.com/dp/B0FX1NQCNJ?linkCode=osi&th=1&psc=1', apple: 'https://geo.music.apple.com/us/album/smells-like-terran-spirit-v-eternal-canticle-of/1848194427?i=1848194433&app=music&ls=1' },
      file: 'assets/music/bgm27.mp3'
    },
    'bgm28': {
      title: 'Palimpsest Of Fallen Hegemony 02 — Halcyon Serenity', catalogue: '0961', release: 391, album: 'SamāššEšrā',
      urls: { spotify: 'https://open.spotify.com/track/28SBb88auGLqAlPyGvnDAg', soundcloud: 'https://soundcloud.com/doug-stoothoff/palimpsest-of-fallen-hegemony-02-halcyon-serenity', tidal: 'http://www.tidal.com/track/422826732', amazon: 'https://music.amazon.com/albums/B0DZVZVB6T/?trackAsin=B0DZVZ39YF&do=play&ref=dm_ff_amazonmusic.3p', apple: 'https://geo.music.apple.com/us/album/palimpsest-of-fallen-hegemony-halcyon-serenity/1805368293?i=1805368296&app=music&ls=1' },
      file: 'assets/music/bgm28.mp3'
    },
    'bgm29': {
      title: 'Radiant Reverie', catalogue: '0821', release: 251, album: 'QuinDeka',
      urls: { spotify: 'https://open.spotify.com/track/0sQWWAvPs89M6xjXXjOpLT', soundcloud: 'https://soundcloud.com/doug-stoothoff/radiant-reverie', tidal: 'http://www.tidal.com/track/349120398', amazon: 'https://music.amazon.com/albums/B0CWJVP8D1/?trackAsin=B0CWJZ44Z5&do=play&ref=dm_ff_featurefm', apple: 'https://geo.music.apple.com/us/album/radiant-reverie/1733144894?i=1733144896&app=music&ls=1' },
      file: 'assets/music/bgm29.mp3'
    },
    'bgm30': {
      title: 'Mirror Fall OST 06 — Stratospheric Starkness', catalogue: '1091', release: 522, album: 'Milostivъ / Milostivŭ',
      urls: { spotify: 'https://open.spotify.com/track/1JQdKr52lmtlDBDWjwnMPt', soundcloud: 'https://soundcloud.com/doug-stoothoff/mirror-fall-ost-06-stratospheric-starkness', tidal: 'http://www.tidal.com/track/492594992', amazon: 'https://music.amazon.com/tracks/B0GK17XN51/?ref=dm_ff_amazonmusic_3p', apple: 'https://geo.music.apple.com/us/album/mirror-fall-official-original-soundtrack-06-stratospheric/1871886173?i=1871886174&app=music&ls=1' },
      file: 'assets/music/bgm30.mp3'
    }
  };

  const REMASTER_MAP = {
    A: { glyph: 'α', label: 'Alpha remaster' },
    B: { glyph: 'β', label: 'Beta remaster' },
    C: { glyph: 'γ', label: 'Gamma remaster' },
  };

  class MusicManager {
    constructor(database) {
      this.db = database || MUSIC_DATABASE;
      this.currentAudio = null;
      this.currentTrackId = null;
      this.currentFile = null;
      this._externalLock = false;
      this.isMuted = false;
      this.volume = 0.5;
      this.sfxGain = 1.0;
      this.nowPlayingEl = document.getElementById('track-title');
      this.buttons = {
        spotify: document.getElementById('music-spotify'),
        soundcloud: document.getElementById('music-soundcloud'),
        tidal: document.getElementById('music-tidal'),
        amazon: document.getElementById('music-amazon'),
        apple: document.getElementById('music-apple'),
      };
      this.bgmKeys = Object.keys(this.db).filter(k => /^bgm\d+$/.test(k)).sort();
      this.bgmCount = this.bgmKeys.length;
      this.setupButtons();
      this.setupControls();
    }

    setupControls() {
      const read = (k, d) => {
        try {
          const v = parseFloat(localStorage.getItem(k));
          return isNaN(v) ? d : Math.min(1, Math.max(0, v));
        } catch (e) { return d; }
      };
      const save = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
      this.volume = read('fof_music_volume', this.volume);
      this.sfxGain = read('fof_sfx_volume', 1);
      window.FOF_SFX_GAIN = this.sfxGain;
      const musicEl = document.getElementById('music-volume');
      const sfxEl = document.getElementById('sfx-volume');
      const shuffleEl = document.getElementById('music-shuffle');
      const muteEl = document.getElementById('music-mute');
      if (musicEl) {
        musicEl.value = String(Math.round(this.volume * 100));
        musicEl.oninput = () => { this.setVolume(musicEl.value / 100); save('fof_music_volume', this.volume); };
      }
      if (sfxEl) {
        sfxEl.value = String(Math.round(this.sfxGain * 100));
        sfxEl.oninput = () => { this.sfxGain = sfxEl.value / 100; window.FOF_SFX_GAIN = this.sfxGain; save('fof_sfx_volume', this.sfxGain); };
      }
      if (shuffleEl) shuffleEl.onclick = () => this.shuffleNext();
      if (muteEl) {
        muteEl.onclick = () => {
          if (window.game && typeof window.game.toggleMute === 'function') window.game.toggleMute();
          else this.setMuted(!this.isMuted);
        };
      }
      const hud = document.getElementById('music-controls');
      if (hud) {
        hud.addEventListener('keydown', (e) => { if (e.target && e.target.type === 'range') e.stopPropagation(); });
        hud.addEventListener('keyup', (e) => { if (e.target && e.target.type === 'range') e.stopPropagation(); });
        hud.addEventListener('pointerup', (e) => { if (e.target && e.target.blur) setTimeout(() => e.target.blur(), 0); });
      }
    }

    // Shuffle button: always picks a DIFFERENT gameplay track than current.
    shuffleNext() {
      if (this._externalLock || this.bgmCount < 1) return;
      const cur = this.currentTrackId;
      let id = cur, guard = 12;
      while (id === cur && guard-- > 0 && this.bgmCount > 1) {
        id = this.bgmKeys[Math.floor(Math.random() * this.bgmCount)];
      }
      if (id === cur) return;
      this.play(id);
      try { if (window.fofSteam) window.fofSteam.consider({ shuffle: true }); } catch (e) {}
    }

    setupButtons() {
      Object.entries(this.buttons).forEach(([key, btn]) => {
        if (!btn) return;
        btn.onclick = () => {
          const t = this.db[this.currentTrackId];
          if (t && t.urls && t.urls[key]) {
            const desk = window.fofDesktop;
            if (desk && desk.openListen) desk.openListen(t.urls[key], key);
            else window.open(t.urls[key], '_blank', 'noopener,noreferrer');
          }
        };
      });
    }

    // Parse release number into { roman, remasterGlyph, remasterLabel }.
    // Remasters use consecutive letters A->α, B->β, C->γ (never G).
    parseRelease(input) {
      const str = String(input == null ? '' : input).trim();
      const m = /^(\d+)([A-Ca-c])?$/.exec(str);
      if (!m) return { roman: str, remasterGlyph: '', remasterLabel: '' };
      let num = parseInt(m[1], 10);
      const lookup = [
        ['M', 1000], ['CM', 900], ['D', 500], ['CD', 400],
        ['C', 100], ['XC', 90], ['L', 50], ['XL', 40],
        ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1],
      ];
      let roman = '';
      for (const [sym, val] of lookup) {
        while (num >= val) { roman += sym; num -= val; }
      }
      const suf = m[2] ? m[2].toUpperCase() : '';
      const rem = REMASTER_MAP[suf] || { glyph: '', label: '' };
      return { roman, remasterGlyph: rem.glyph, remasterLabel: rem.label };
    }

    toRoman(input) {
      const p = this.parseRelease(input);
      return p.roman + p.remasterGlyph;
    }

    isLocked() { return !!this._externalLock; }

    // Atomic lock for verified playback / capture: sets exact track & blocks auto-shuffle overwrites.
    setTrackLock(id, silent = false) {
      const t = this.db[id];
      if (!t) return null;
      this._externalLock = true;
      if (this.currentAudio) {
        try { this.currentAudio.pause(); this.currentAudio.src = ''; } catch (_) {}
        this.currentAudio = null;
      }
      this.currentTrackId = id;
      this.currentFile = t.file;
      this.updateUI(t);
      if (!silent) {
        this.currentAudio = new Audio(t.file);
        this.currentAudio.loop = true;
        this.currentAudio.volume = this.isMuted ? 0 : this.volume;
        this.currentAudio.play().catch(() => {});
      }
      return { id, title: t.title, catalogue: t.catalogue, release: String(t.release), album: t.album, file: t.file };
    }

    clearTrackLock() { this._externalLock = false; }

    play(id) {
      if (this._externalLock) return;
      const t = this.db[id];
      if (!t) return;
      if (this.currentTrackId === id && this.currentAudio && this.currentFile === t.file) {
        this.updateUI(t);
        return;
      }
      if (this.currentAudio) {
        try { this.currentAudio.pause(); this.currentAudio.src = ''; } catch (_) {}
        this.currentAudio = null;
      }
      this.currentTrackId = id;
      this.currentFile = t.file;
      this.updateUI(t);
      this.currentAudio = new Audio(t.file);
      this.currentAudio.loop = true;
      this.currentAudio.volume = this.isMuted ? 0 : this.volume;
      this.currentAudio.play().catch(() => {});
    }

    updateUI(t) {
      if (!t) return;
      if (!this.nowPlayingEl) this.nowPlayingEl = document.getElementById('track-title');
      if (this.nowPlayingEl) {
        const rel = this.parseRelease(t.release);
        const cat = t.catalogue ? ` #${t.catalogue}` : '';
        const rom = rel.roman ? ` [${rel.roman}]` : '';
        this.nowPlayingEl.textContent = '';
        this.nowPlayingEl.appendChild(document.createTextNode(`${t.title}${cat}${rom}`));
        if (rel.remasterGlyph) {
          const sp = document.createElement('span');
          sp.className = 'music-remaster';
          sp.title = rel.remasterLabel;
          sp.textContent = rel.remasterGlyph;
          this.nowPlayingEl.appendChild(sp);
        }
        this.nowPlayingEl.dataset.trackId = this.currentTrackId || '';
        this.nowPlayingEl.dataset.trackFile = t.file || '';
      }
      const albumEl = document.getElementById('music-album');
      if (albumEl) albumEl.textContent = `| ALBUM: ${t.album}`;
      // Hide buttons whose service has no published URL (never render a dead button)
      Object.entries(this.buttons).forEach(([key, btn]) => {
        if (!btn) return;
        const hasUrl = Boolean(t.urls && t.urls[key]);
        btn.style.display = hasUrl ? '' : 'none';
        btn.disabled = !hasUrl;
      });
    }

    setVolume(v) {
      this.volume = Math.min(1, Math.max(0, Number(v) || 0));
      if (this.currentAudio && !this.isMuted) this.currentAudio.volume = this.volume;
    }

    setMuted(m) {
      this.isMuted = !!m;
      if (this.currentAudio) this.currentAudio.volume = this.isMuted ? 0 : this.volume;
      const muteEl = document.getElementById('music-mute');
      if (muteEl) {
        muteEl.textContent = this.isMuted ? '🔇 Muted' : '🔊 Mute';
        muteEl.setAttribute('aria-pressed', this.isMuted ? 'true' : 'false');
      }
    }

    // Re-issue the current track once audio is unlocked by a user gesture.
    resumeCurrent() {
      if (this._externalLock) return;
      const id = this.currentTrackId || 'title';
      if (this.currentAudio) {
        try { this.currentAudio.pause(); this.currentAudio.src = ''; } catch (_) {}
        this.currentAudio = null;
      }
      this.currentTrackId = null;
      this.currentFile = null;
      this.play(id);
    }

    shuffleGameplay() {
      if (this._externalLock || this.bgmCount < 1) return;
      const id = this.bgmKeys[Math.floor(Math.random() * this.bgmCount)];
      this.play(id);
      try { if (window.fofSteam) window.fofSteam.consider({ shuffle: true }); } catch (e) {}
    }
  }

  window.MUSIC_DATABASE = MUSIC_DATABASE;
  window.MusicManager = MusicManager;
})();
