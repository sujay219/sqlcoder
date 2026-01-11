export class GrammarError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GrammarError';
  }
}

export class UnsupportedFeatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFeatureError';
  }
}

export class AmbiguousQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AmbiguousQueryError';
  }
}