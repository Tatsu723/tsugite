import type { Exercise } from '../../types';
import x01 from './x01';
import x02 from './x02';
import x09 from './x09';
import x12 from './x12';
import x25 from './x25';
import x29 from './x29';
import x33 from './x33';
import x34 from './x34';
import x37 from './x37';
import x38 from './x38';
import x39 from './x39';
import x40 from './x40';

/** 章の ID → 本文の途中に <Exercise id="..." /> で置く演習問題（周辺知識編） */
export const extraExercises: Record<string, Exercise[]> = { x01, x02, x09, x12, x25, x29, x33, x34, x37, x38, x39, x40 };
