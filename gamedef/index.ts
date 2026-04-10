import { resources } from './resources.js';
import { producers } from './producers.js';
import { upgrades } from './upgrades.js';
import { technologies } from './technologies.js';
import { actions } from './actions.js';
import type { GameDef } from '../engine/types.js';

export const gamedef: GameDef = {
  resources,
  producers,
  upgrades,
  technologies,
  actions,
};
