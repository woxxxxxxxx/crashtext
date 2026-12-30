import type { Page } from 'playwright-core';
import type { Options, Result } from './engine.mjs';

export interface TestOptions extends Options {
  repair?: boolean;
  budget?: number;
  onStage?: (stage: 'stressed' | 'repaired', result: Result) => void | Promise<void>;
}

export function testPage(page: Page, options?: TestOptions): Promise<Result>;
export function hasFailure(result: Result): boolean;
