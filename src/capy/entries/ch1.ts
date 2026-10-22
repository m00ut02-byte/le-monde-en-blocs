import { registerRoot } from 'remotion';
import { chapterRoot } from './chapterRoot';
import { Ch1 } from '../chapters/Ch1';
registerRoot(chapterRoot(1, Ch1));
