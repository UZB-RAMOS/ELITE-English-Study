/** Uzbek, Russian, English. */
export type T3 = readonly [uz: string, ru: string, en: string];
export const titles = ([titleUz, titleRu, titleEn]: T3) => ({ titleUz, titleRu, titleEn });
export const bodies = ([bodyUz, bodyRu, bodyEn]: T3) => ({ bodyUz, bodyRu, bodyEn });
export const descriptions = ([descriptionUz, descriptionRu, descriptionEn]: T3) => ({ descriptionUz, descriptionRu, descriptionEn });
/** The right option stands first in the source; its place in the list is moved by the number of the question. */
export const placeAnswer = (options: string[], turn: number): { options: string[]; answer: number } => {
  const [right, ...wrong] = options as [string, ...string[]];
  const answer = (turn * 7 + 1) % options.length;
  return { options: [...wrong.slice(0, answer), right, ...wrong.slice(answer)], answer };
};
/** The words of a sentence in another order, the same one on every run. The capital and the last mark stay, because they belong to the words. */
export const mixWords = (sentence: string): string[] => {
  const words = sentence.split(' ');
  const mixed = words.map((_, index) => words[(index * 2 + 1) % (words.length % 2 ? words.length : words.length + 1)] ?? '').filter(Boolean);
  return mixed.length === words.length && mixed.join(' ') !== sentence ? mixed : words.toReversed();
};
