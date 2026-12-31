export interface QuizSign {
  src: string;
  title: string;
  description: string;
  answer?: string;
  decoys?: string[];
}

export interface SignQuestion {
  image: QuizSign;
  options: string[];
  correctIndex: number;
}

export type QuizDifficulty = "easy" | "medium" | "hard";

const OPTION_COUNT = 4;
const WRONG_POOL_SIZE = 7;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const APPEARANCE_WORDS =
  /\b(red|blue|yellow|white|black|green|orange|brown|amber|grey|gray|circle|circular|diamond|triangle|triangular|rectangle|rectangular|octagon|octagonal|square|border|arrow|symbol|shape)\b/i;

function meaningOf(description: string): string {
  const sentences = description.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [description];
  let start = 0;
  while (start < sentences.length - 1 && APPEARANCE_WORDS.test(sentences[start])) start++;
  return sentences
    .slice(start)
    .map((sentence) => {
      const [lead, aside] = sentence.split(" — ");
      return aside && APPEARANCE_WORDS.test(aside) ? `${lead}.` : sentence;
    })
    .join(" ");
}

export function answerOf(sign: QuizSign): string {
  return sign.answer ?? meaningOf(sign.description);
}

const SIMILARITY_STOP_WORDS = new Set([
  "the", "and", "for", "you", "your", "this", "that", "with", "are", "not", "but", "its", "from",
  "into", "any", "all", "can", "may", "must", "has", "have", "will", "until", "when", "where", "sign",
  "signs", "road", "here", "there", "which", "than", "more", "also", "only", "one",
]);

const SIGN_TOPICS: RegExp[] = [
  /\b(atm|touch 'n go|money|toll|smarttag|rfid|etc|fare|reload|transit|customer service)\b/i,
  /\b(petrol|repair|truck stop|layby|rest|r&r|restaurant|obr|wakaf|toilet|surau|mosque|shelter)\b/i,
  /\b(hospital|emergency|sos|telephone|phone|police)\b/i,
  /\b(bus stop|jetty|pier|airport|public transportation|train)\b/i,
  /\b(information centre|wi-fi|university|hotel|golf|commercial|industrial|government|housing|township|town)\b/i,
  /\b(parking|oku|disabled)\b/i,
  /\b(turn|u-turn|p-turn|straight|keep left|keep right|one way|pass either|pass onto|detour|chevron|bend|curve|winding|roundabout)\b/i,
  /\b(junction|crossroad|merging|intersection)\b/i,
  /\b(lane|overtak\w*)\b/i,
  /\b(motorcycles?|bicycles?|tricycles?|heavy vehicles|lorries|buses|trishaw|cargo|slow-moving|designated vehicles)\b/i,
  /\b(weight|height|width|tonnes?|narrows?|tunnel)\b/i,
  /\b(stop|stopping|parking|horns?|yield|give way)\b/i,
  /\b(speed|reduce)\b/i,
  /\b(construction|flagman|closed|temporary|apolog\w*|cooperation|blockage)\b/i,
  /\b(exit|interchange|gantry|distance|kilometres?|metres?|milestones?|markers?)\b/i,
  /\b(start of|end of|entrance|border|boundary|maintenance)\b/i,
  /\b(tourist|fishing|swimming|recreation|camping|waterfall|vista)\b/i,
  /\b(landslide|fog\w*|high voltage|slope|children|handicap|railroad|obstacle|danger|bridge|two-way|signals)\b/i,
  /\b(route|shield|road names?|asian highway)\b/i,
];

function topicsOf(title: string): Set<number> {
  return new Set(SIGN_TOPICS.flatMap((pattern, index) => (pattern.test(title) ? [index] : [])));
}

function sharedTopicCount(a: Set<number>, b: Set<number>): number {
  let shared = 0;
  for (const topic of a) if (b.has(topic)) shared++;
  return shared;
}

function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .match(/[a-z]{3,}/g)
      ?.filter((word) => !SIMILARITY_STOP_WORDS.has(word))
      .map((word) => word.replace(/(ing|ed|es|s)$/, "")) ?? [],
  );
}

type WeightedWords = Map<string, number>;

function weighWords(sets: Set<string>[]): WeightedWords[] {
  const documentFrequency = new Map<string, number>();
  for (const set of sets) for (const word of set) documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
  return sets.map(
    (set) => new Map([...set].map((word) => [word, Math.log((sets.length + 1) / documentFrequency.get(word)!)])),
  );
}

function similarity(a: WeightedWords, b: WeightedWords): number {
  let shared = 0;
  let normA = 0;
  let normB = 0;
  for (const [word, weight] of a) {
    normA += weight * weight;
    const other = b.get(word);
    if (other !== undefined) shared += weight * other;
  }
  for (const weight of b.values()) normB += weight * weight;
  return normA === 0 || normB === 0 ? 0 : shared / Math.sqrt(normA * normB);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function pickWrongAnswers(decoys: string[], similarMostFirst: string[], difficulty: QuizDifficulty): string[] {
  const needed = OPTION_COUNT - 1;
  if (difficulty === "hard") {
    return decoys.length >= needed
      ? shuffle(decoys).slice(0, needed)
      : unique([...decoys, ...similarMostFirst]).slice(0, needed);
  }
  if (difficulty === "medium") {
    return shuffle(unique([...decoys, ...similarMostFirst.slice(0, WRONG_POOL_SIZE)])).slice(0, needed);
  }
  return shuffle(similarMostFirst.slice(-WRONG_POOL_SIZE)).slice(0, needed);
}

function oneSignPerAnswer(signs: QuizSign[]): QuizSign[] {
  const byAnswer = new Map<string, QuizSign[]>();
  for (const sign of signs) byAnswer.set(answerOf(sign), [...(byAnswer.get(answerOf(sign)) ?? []), sign]);
  return [...byAnswer.values()].map((variants) => shuffle(variants)[0]);
}

export interface SignPick {
  src: string;
  answer: string | null;
}

export function isSignQuizPassed(correctCount: number, total: number): boolean {
  return correctCount * 2 > total;
}

export function passesSignQuiz(signs: QuizSign[], picks: SignPick[], limit?: number): boolean {
  const answers = new Map(signs.map((sign) => [sign.src, answerOf(sign)]));
  const total = Math.min(new Set(answers.values()).size, limit ?? Infinity);
  const asked = new Set(picks.map((pick) => answers.get(pick.src)));
  if (asked.has(undefined) || asked.size !== picks.length || picks.length !== total) return false;
  return isSignQuizPassed(picks.filter((pick) => pick.answer === answers.get(pick.src)).length, total);
}

export function buildQuestions(
  signs: QuizSign[],
  difficulty: QuizDifficulty,
  limit?: number,
): SignQuestion[] {
  const answers = new Map(signs.map((sign) => [sign.src, answerOf(sign)]));
  const weighted = weighWords(signs.map((sign) => keywords(`${sign.title} ${answers.get(sign.src)}`)));
  const words = new Map(signs.map((sign, index) => [sign.src, weighted[index]]));
  const topics = new Map(signs.map((sign) => [sign.src, topicsOf(sign.title)]));

  return shuffle(oneSignPerAnswer(signs)).slice(0, limit).map((sign) => {
    const answer = answers.get(sign.src)!;
    const target = words.get(sign.src)!;
    const targetTopics = topics.get(sign.src)!;
    const similarMostFirst = unique(
      shuffle(signs.filter((other) => other.src !== sign.src))
        .map((other) => ({
          meaning: answers.get(other.src)!,
          score: sharedTopicCount(targetTopics, topics.get(other.src)!) + similarity(target, words.get(other.src)!),
        }))
        .sort((a, b) => b.score - a.score)
        .map(({ meaning }) => meaning),
    ).filter((meaning) => meaning !== answer);
    const decoys = unique(sign.decoys ?? []).filter((decoy) => decoy !== answer);

    const options = shuffle([answer, ...pickWrongAnswers(decoys, similarMostFirst, difficulty)]);
    return { image: sign, options, correctIndex: options.indexOf(answer) };
  });
}
