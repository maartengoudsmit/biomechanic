// ---------------------------------------------------------------------------
// Gamedef types
// ---------------------------------------------------------------------------

export type ResourceId = string;
export type ProducerId = string;
export type UpgradeId = string;
export type TechnologyId = string;
export type ActionId = string;

export type EffectTargetType =
  | 'producerRate'
  | 'producerCost'
  | 'producerScaling'
  | 'upgradeCost'
  | 'actionYield'
  | 'resourceCap'
  | 'globalMultiplier';

export interface EffectTarget {
  type: EffectTargetType;
  producer?: string;
  resource?: string;
  upgrade?: string;
  action?: string;
}

export interface Effect {
  target: EffectTarget;
  operation: 'add' | 'multiply';
  value: number;
}

export interface PrestigeEffect {
  target: EffectTarget;
  operation: 'add' | 'multiply';
  value: number | ((state: GameState) => number);
}

export type ResetScope = 'resources' | 'producers' | 'upgrades';

export interface ResourceDef {
  id: ResourceId;
  label: string;
  description: string;
  initial?: number;
  cap: number | null | ((state: GameState) => number);
  displayPriority?: number;
}

export interface ProducerDef {
  id: ProducerId;
  label: string;
  description: string;
  flavor?: string;
  cost: Record<ResourceId, number>;
  costScaling?: number;
  rates: Record<ResourceId, number>;
  starvationBehaviour?: 'pause' | 'scale';
  unlockCondition?: (state: GameState) => boolean;
  maxOwned?: number | null;
}

export interface UpgradeDef {
  id: UpgradeId;
  label: string;
  description: string;
  cost: Record<ResourceId, number>;
  effects: Effect[];
  unlockCondition?: (state: GameState) => boolean;
}

export interface TechnologyDef {
  id: TechnologyId;
  label: string;
  tier: number;
  evolutionCondition: (state: GameState) => boolean;
  prestigeEffects: PrestigeEffect[];
  resetScope: ResetScope[];
  unlocks?: string[];
}

export interface ActionDef {
  id: ActionId;
  label: string;
  description: string;
  flavor?: string;
  yields: Record<ResourceId, number | ((state: GameState) => number)>;
  cooldown?: number | null;
  automationUpgrade?: string | null;
  unlockCondition?: (state: GameState) => boolean;
}

export interface GameDef {
  resources: ResourceDef[];
  producers: ProducerDef[];
  upgrades: UpgradeDef[];
  technologies: TechnologyDef[];
  actions: ActionDef[];
}

// ---------------------------------------------------------------------------
// State types
// ---------------------------------------------------------------------------

export interface ResourceState {
  amount: number;
  lifetime: number;
}

export interface ProducerState {
  owned: number;
  unlocked: boolean;
}

export interface UpgradeState {
  bought: boolean;
  unlocked: boolean;
}

export interface TechnologyState {
  unlocked: boolean;
  completions: number;
}

export interface ActionState {
  unlocked: boolean;
  lastUsed: number | null;
  totalUses: number;
}

export interface MetaState {
  startedAt: number;
  lastTick: number;
  totalPlayTime: number;
  version: number;
}

export interface GameState {
  resources: Record<ResourceId, ResourceState>;
  producers: Record<ProducerId, ProducerState>;
  upgrades: Record<UpgradeId, UpgradeState>;
  technologies: Record<TechnologyId, TechnologyState>;
  actions: Record<ActionId, ActionState>;
  meta: MetaState;
}
