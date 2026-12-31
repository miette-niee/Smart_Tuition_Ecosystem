export interface SignQuizEntry {
  answer?: string;
  decoys: string[];
}

export type SignQuizEntries = Record<string, SignQuizEntry>;
