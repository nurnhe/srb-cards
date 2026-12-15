// Topics: ready-made word lists to start from, one per everyday theme.
//
// A topic is just a tag. Adding a suggested word saves it with the topic's
// tag (`tag` below), so the words show up under that tag in the Words list
// and Practice can be narrowed to the topic with the usual tag filter. No
// database change was needed for any of this.
//
// Serbian is written in Latin script and lower case, the way the server
// stores it anyway. Russian translations use "е", never "ё", because answer
// checking compares letters exactly and nobody types "ё". Several
// translations are separated by commas, like everywhere else in the app.
// A Serbian word should appear in only one topic (a test checks this).

import { findDuplicateWord, normalize } from './logic';

export const TOPICS = [
  {
    tag: 'hrana',
    title: 'Храна',
    icon: '🍞',
    words: [
      ['hleb', 'хлеб'],
      ['mleko', 'молоко'],
      ['sir', 'сыр'],
      ['meso', 'мясо'],
      ['piletina', 'курица, курятина'],
      ['riba', 'рыба'],
      ['jaje', 'яйцо'],
      ['voće', 'фрукты'],
      ['povrće', 'овощи'],
      ['jabuka', 'яблоко'],
      ['krompir', 'картофель, картошка'],
      ['paradajz', 'помидор'],
      ['luk', 'лук'],
      ['so', 'соль'],
      ['šećer', 'сахар'],
      ['pirinač', 'рис'],
      ['supa', 'суп'],
      ['kafa', 'кофе'],
      ['čaj', 'чай'],
      ['voda', 'вода'],
      ['pivo', 'пиво'],
      ['doručak', 'завтрак'],
      ['ručak', 'обед'],
      ['večera', 'ужин'],
      ['jesti', 'есть'],
      ['piti', 'пить'],
      ['gladan', 'голодный'],
      ['ukusan', 'вкусный'],
    ],
  },
  {
    tag: 'prevoz',
    title: 'Превоз',
    icon: '🚌',
    words: [
      ['autobus', 'автобус'],
      ['tramvaj', 'трамвай'],
      ['voz', 'поезд'],
      ['stanica', 'остановка, станция'],
      ['aerodrom', 'аэропорт'],
      ['avion', 'самолет'],
      ['taksi', 'такси'],
      ['auto', 'машина, автомобиль'],
      ['bicikl', 'велосипед'],
      ['karta', 'билет'],
      ['vozač', 'водитель'],
      ['put', 'дорога, путь'],
      ['ulica', 'улица'],
      ['raskrsnica', 'перекресток'],
      ['semafor', 'светофор'],
      ['levo', 'налево, слева'],
      ['desno', 'направо, справа'],
      ['pravo', 'прямо'],
      ['putovati', 'путешествовать, ездить'],
      ['voziti', 'вести, водить'],
      ['kasniti', 'опаздывать'],
      ['polazak', 'отправление'],
      ['dolazak', 'прибытие'],
    ],
  },
  {
    tag: 'kod lekara',
    title: 'Код лекара',
    icon: '🩺',
    words: [
      ['lekar', 'врач'],
      ['bolnica', 'больница'],
      ['apoteka', 'аптека'],
      ['lek', 'лекарство'],
      ['recept', 'рецепт'],
      ['bolestan', 'больной'],
      ['bol', 'боль'],
      ['boleti', 'болеть'],
      ['glava', 'голова'],
      ['stomak', 'живот'],
      ['grlo', 'горло'],
      ['zub', 'зуб'],
      ['ruka', 'рука'],
      ['noga', 'нога'],
      ['leđa', 'спина'],
      ['srce', 'сердце'],
      ['temperatura', 'температура'],
      ['prehlada', 'простуда'],
      ['kašalj', 'кашель'],
      ['alergija', 'аллергия'],
      ['pregled', 'осмотр'],
      ['zdravlje', 'здоровье'],
      ['zdrav', 'здоровый'],
      ['hitna pomoć', 'скорая помощь'],
    ],
  },
  {
    tag: 'kuća',
    title: 'Кућа и стан',
    icon: '🏠',
    words: [
      ['kuća', 'дом'],
      ['stan', 'квартира'],
      ['soba', 'комната'],
      ['kuhinja', 'кухня'],
      ['kupatilo', 'ванная'],
      ['spavaća soba', 'спальня'],
      ['vrata', 'дверь'],
      ['prozor', 'окно'],
      ['sto', 'стол'],
      ['stolica', 'стул'],
      ['krevet', 'кровать'],
      ['ormar', 'шкаф'],
      ['frižider', 'холодильник'],
      ['šporet', 'плита'],
      ['lampa', 'лампа'],
      ['ogledalo', 'зеркало'],
      ['tepih', 'ковер'],
      ['ključ', 'ключ'],
      ['zid', 'стена'],
      ['pod', 'пол'],
      ['sprat', 'этаж'],
      ['komšija', 'сосед'],
      ['kirija', 'аренда, арендная плата'],
    ],
  },
  {
    tag: 'porodica',
    title: 'Породица',
    icon: '👪',
    words: [
      ['porodica', 'семья'],
      ['majka', 'мать, мама'],
      ['otac', 'отец'],
      ['roditelji', 'родители'],
      ['brat', 'брат'],
      ['sestra', 'сестра'],
      ['sin', 'сын'],
      ['ćerka', 'дочь'],
      ['dete', 'ребенок'],
      ['deca', 'дети'],
      ['muž', 'муж'],
      ['žena', 'жена, женщина'],
      ['deda', 'дедушка'],
      ['baka', 'бабушка'],
      ['unuk', 'внук'],
      ['ujak', 'дядя'],
      ['tetka', 'тетя'],
      ['rođak', 'родственник, двоюродный брат'],
      ['momak', 'парень'],
      ['devojka', 'девушка'],
      ['venčanje', 'свадьба'],
    ],
  },
  {
    tag: 'kupovina',
    title: 'Куповина',
    icon: '🛒',
    words: [
      ['prodavnica', 'магазин'],
      ['pijaca', 'рынок'],
      ['cena', 'цена'],
      ['novac', 'деньги'],
      ['kusur', 'сдача'],
      ['račun', 'счет, чек'],
      ['kasa', 'касса'],
      ['kartica', 'карта, карточка'],
      ['gotovina', 'наличные'],
      ['skup', 'дорогой'],
      ['jeftin', 'дешевый'],
      ['kupiti', 'купить'],
      ['platiti', 'заплатить'],
      ['prodavac', 'продавец'],
      ['kesa', 'пакет'],
      ['popust', 'скидка'],
      ['veličina', 'размер'],
      ['koliko košta', 'сколько стоит'],
      ['otvoreno', 'открыто'],
      ['zatvoreno', 'закрыто'],
    ],
  },
  {
    tag: 'odeća',
    title: 'Одећа',
    icon: '👕',
    words: [
      ['odeća', 'одежда'],
      ['košulja', 'рубашка'],
      ['majica', 'футболка, майка'],
      ['pantalone', 'брюки, штаны'],
      ['suknja', 'юбка'],
      ['haljina', 'платье'],
      ['jakna', 'куртка'],
      ['kaput', 'пальто'],
      ['džemper', 'свитер'],
      ['cipele', 'туфли, ботинки'],
      ['patike', 'кроссовки'],
      ['čarape', 'носки'],
      ['šešir', 'шляпа'],
      ['kapa', 'шапка'],
      ['šal', 'шарф'],
      ['rukavice', 'перчатки, варежки'],
      ['kišobran', 'зонт, зонтик'],
      ['torba', 'сумка'],
      ['obući', 'надеть, одеть'],
      ['skinuti', 'снять'],
    ],
  },
  {
    tag: 'posao',
    title: 'Посао',
    icon: '💼',
    words: [
      ['posao', 'работа'],
      ['raditi', 'работать'],
      ['kancelarija', 'офис'],
      ['šef', 'начальник, шеф'],
      ['kolega', 'коллега'],
      ['plata', 'зарплата'],
      ['sastanak', 'встреча, совещание'],
      ['radno vreme', 'рабочее время'],
      ['firma', 'фирма, компания'],
      ['ugovor', 'договор, контракт'],
      ['odmor', 'отпуск, отдых'],
      ['računar', 'компьютер'],
      ['zadatak', 'задача, задание'],
      ['rok', 'срок'],
      ['iskustvo', 'опыт'],
      ['razgovor za posao', 'собеседование'],
      ['penzija', 'пенсия'],
    ],
  },
  {
    tag: 'vreme',
    title: 'Време напољу',
    icon: '🌦️',
    words: [
      ['vreme', 'погода, время'],
      ['sunce', 'солнце'],
      ['kiša', 'дождь'],
      ['sneg', 'снег'],
      ['vetar', 'ветер'],
      ['oblak', 'облако'],
      ['magla', 'туман'],
      ['oluja', 'буря, гроза'],
      ['nebo', 'небо'],
      ['toplo', 'тепло'],
      ['hladno', 'холодно'],
      ['vruće', 'жарко'],
      ['sunčano', 'солнечно'],
      ['oblačno', 'облачно'],
      ['pada kiša', 'идет дождь'],
      ['proleće', 'весна'],
      ['leto', 'лето'],
      ['jesen', 'осень'],
      ['zima', 'зима'],
    ],
  },
  {
    tag: 'dani',
    title: 'Дани и сати',
    icon: '📅',
    words: [
      ['ponedeljak', 'понедельник'],
      ['utorak', 'вторник'],
      ['sreda', 'среда'],
      ['četvrtak', 'четверг'],
      ['petak', 'пятница'],
      ['subota', 'суббота'],
      ['nedelja', 'воскресенье, неделя'],
      ['vikend', 'выходные'],
      ['danas', 'сегодня'],
      ['sutra', 'завтра'],
      ['juče', 'вчера'],
      ['jutro', 'утро'],
      ['veče', 'вечер'],
      ['noć', 'ночь'],
      ['dan', 'день'],
      ['sat', 'час, часы'],
      ['minut', 'минута'],
      ['mesec', 'месяц'],
      ['godina', 'год'],
      ['praznik', 'праздник'],
      ['rođendan', 'день рождения'],
    ],
  },
];

// For one topic, sorts its suggested words into three lists:
//   added      — already in the person's words AND tagged with this topic
//   untagged   — already in their words, but not tagged with this topic yet
//                (one tap tags the existing word instead of creating a copy)
//   suggested  — not in their words at all
// Each entry is { sr, ru, word } where `word` is the saved word, if any.
// Matching ignores case and script, the same way the Add form spots a
// duplicate (findDuplicateWord).
export function sortTopicWords(topic, words, tags) {
  const tag = findTagByName(tags, topic.tag);
  const added = [];
  const untagged = [];
  const suggested = [];
  for (const [sr, ru] of topic.words) {
    const word = findDuplicateWord(sr, words);
    if (!word) suggested.push({ sr, ru, word: null });
    else if (tag && (word.tagIds || []).includes(tag.id)) added.push({ sr, ru, word });
    else untagged.push({ sr, ru, word });
  }
  return { added, untagged, suggested };
}

// Tag names are matched the way the server matches them: ignoring case.
export function findTagByName(tags, name) {
  const target = normalize(name || '');
  return (tags || []).find((t) => normalize(t.name) === target) || null;
}

// How many of the person's words carry the topic's tag — includes words they
// added themselves that aren't on the built-in list.
export function countTopicWords(topic, words, tags) {
  const tag = findTagByName(tags, topic.tag);
  if (!tag) return 0;
  return (words || []).filter((w) => (w.tagIds || []).includes(tag.id)).length;
}
