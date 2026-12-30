export type Scenario =
  | 'name' | 'german' | 'email' | 'id' | 'money' | 'arabic' | 'cjk'
  | 'emoji' | 'url' | 'expand' | 'large' | 'spacing' | 'custom' | 'original';

export interface Options {
  scenario?: Scenario;
  selector?: string;
  limit?: number;
  /** Required for the custom scenario. */
  text?: string;
}

export interface Finding {
  selector: string;
  boundary: string;
  kind: 'clip-x' | 'clip-y' | 'spill-x' | 'spill-y' | 'layout-x' | 'ellipsis' | 'clamp' | 'hidden';
  axis: 'x' | 'y' | 'none';
  px: number;
  review: boolean;
}

export interface Snapshot {
  findings: Finding[];
  pageOverflow: number;
}

export interface Delta extends Snapshot {
  pageDelta: number;
}

export interface Repair {
  css: string;
  cleared: number;
  attempts: number;
  after: Delta;
}

export interface Result {
  scenario: Scenario;
  width: number;
  tested: number;
  limited: boolean;
  baseline: Snapshot;
  stressed: Delta;
  repair?: Repair;
}

export interface Session {
  cases: { id: Scenario; label: string; text: string; lang: string }[];
  selectorFor(el: Element): string | null;
  run(options?: Options): Result;
  repair(options?: { budget?: number }): Repair;
  reset(): void;
  verify(): true;
}

export function createCrashText(doc?: Document): Session;
