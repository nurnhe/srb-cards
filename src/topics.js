// Topics: ready-made word lists to start from, one per everyday theme.
//
// A topic belongs to the word (table word_topics, migration 012), not to the
// person: everyone who can see a word sees its topics, so words shared to a
// study group show under the same topic for every member. That's how topics
// differ from tags, which stay personal. A word's topics arrive from the
// server as `word.topics`, a list of topic ids like 'hrana'.
//
// Serbian is written in Latin script and lower case, the way the server
// stores it anyway. Russian translations use "е", never "ё", because answer
// checking compares letters exactly and nobody types "ё". Several
// translations are separated by commas, like everywhere else in the app.
// A Serbian word should appear in only one topic (a test checks this).

import { findDuplicateWord, scopeWords } from './logic';

export const TOPICS = [
  {
    id: 'hrana',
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
    id: 'prevoz',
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
    id: 'kod lekara',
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
    id: 'kuća',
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
    id: 'porodica',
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
    id: 'kupovina',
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
    id: 'odeća',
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
    id: 'posao',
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
    id: 'vreme',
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
    id: 'dani',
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

export function topicTitle(id) {
  return TOPICS.find((t) => t.id === id)?.title || id;
}

const hasTopic = (word, topicId) => (word.topics || []).includes(topicId);

// The words a topic screen works with for a given place: 'mine' (the
// person's own words) or a group id (the words shared to that group).
export function wordsForPlace(words, place) {
  return place === 'mine' ? (words || []).filter((w) => w.mine) : scopeWords(words, place);
}

// For one topic and one place ('mine' or a group id), sorts the topic's
// suggested words into three lists:
//   added      — already there, and in this topic
//   existing   — a word that's already saved but not in this topic here yet:
//                either it's there without the topic, or it's one of the
//                person's own words not yet shared to this group. One tap
//                adds the topic (and shares it), instead of saving a copy.
//   suggested  — nowhere yet
// Each entry is { sr, ru, word } where `word` is the saved word, if any.
// Matching ignores case and script, the same way the Add form spots a
// duplicate (findDuplicateWord).
export function sortTopicWords(topic, words, place) {
  const here = wordsForPlace(words, place);
  const own = (words || []).filter((w) => w.mine);
  const added = [];
  const existing = [];
  const suggested = [];
  for (const [sr, ru] of topic.words) {
    const word = findDuplicateWord(sr, here) || findDuplicateWord(sr, own);
    if (!word) suggested.push({ sr, ru, word: null });
    else if (here.includes(word) && hasTopic(word, topic.id)) added.push({ sr, ru, word });
    else existing.push({ sr, ru, word });
  }
  return { added, existing, suggested };
}

// Every word in a topic at a place — including words not on the built-in
// list that someone put into the topic themselves.
export function topicWords(topicId, words, place) {
  return wordsForPlace(words, place).filter((w) => hasTopic(w, topicId));
}
