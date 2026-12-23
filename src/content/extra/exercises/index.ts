import type { Exercise } from '../../types';
import x01 from './x01';
import x09 from './x09';
import x25 from './x25';
import x33 from './x33';
import x34 from './x34';

/** 章の ID → 本文の途中に <Exercise id="..." /> で置く演習問題（周辺知識編） */
export const extraExercises: Record<string, Exercise[]> = { x01, x09, x25, x33, x34 };
