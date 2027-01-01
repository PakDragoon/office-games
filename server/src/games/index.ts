import { brainrot } from './guess-that-brainrot';
import { spoilerStripes } from './spoiler-stripes';
import { trustNobody } from './trust-nobody';
import type { GameModule } from '../core/game';
import { alzheimers } from './alzheimers';
import { atozap } from './atozap';
import { backToSchool } from './back-to-school';
import { fastFingers } from './fastfingers';
import { flipchip } from './flipchip';
import { forehead } from './forehead';
import { guesstimate } from './guesstimate';
import { lettuce } from './lettuce';
import { daCringey } from './leonardo-da-cringey';
import { liar } from './liar';
import { lowball } from './lowball';
import { ludo } from './ludo';
import { melonburst } from './melonburst';
import { badAlibi } from './bad-alibi';
import { peckingOrder } from './pecking-order';
import { pinDrop } from './pin-drop';
import { rotten } from './rotten';
import { secretSauce } from './the-secret-sauce';
import { thulla } from './thulla';
import { wordwich } from './wordwich';

/** Games that run on the server, by URL path. */
export const GAMES: Record<string, GameModule> = {
  rotten,
  'the-liar': liar,
  thulla,
  guesstimate,
  melonburst,
  flipchip,
  'fast-fingers': fastFingers,
  'lettuce-party': lettuce,
  forehead,
  'a-to-zap': atozap,
  alzheimers,
  'the-secret-sauce': secretSauce,
  'pecking-order': peckingOrder,
  'pin-drop': pinDrop,
  ludo,
  lowball,
  'trust-nobody': trustNobody,
  'guess-that-brainrot': brainrot,
  'spoiler-stripes': spoilerStripes,
  'leonardo-da-cringey': daCringey,
  'bad-alibi': badAlibi,
  'wordwich': wordwich,
  'back-to-school': backToSchool,
};
