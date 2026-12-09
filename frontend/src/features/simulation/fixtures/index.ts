import data from './sim001.json?raw';
import type { TwinFixture } from '../types';

// This artifact is projected and verified by scripts/export-twin-fixture.py.
export const fixture: TwinFixture = JSON.parse(data);
