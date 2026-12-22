// Optional, fair monetisation. Off by default: the shipped build has no ad or billing code at all.
// With mode "on" (set by `npm run monetize`) a player may watch one ad for a hint, or buy a one-time Supporter pack.
// Every call fails open: if an ad or a purchase cannot run, the player is never blocked.
import {registerPlugin, Capacitor} from '@capacitor/core';
import cfg from './monet.config.json';
export const mode = cfg.mode;
export const active = () => cfg.mode === 'on' && Capacitor.isNativePlatform();
let AdMob, Purchases;
const ad = () => AdMob || (AdMob = registerPlugin('AdMob'));
const pu = () => Purchases || (Purchases = registerPlugin('NativePurchases'));
let ready = false;
export async function init(){
  if(!active()||ready) return;
  try{ await ad().initialize({}); ready = true; }catch{ ready = false; }
}
// Resolves true when the player should receive the reward. Fails open.
export async function watchForHint(){
  if(!active()) return true;
  try{
    await init();
    await ad().prepareRewardVideoAd({adId: cfg.rewardedUnitId});
    await ad().showRewardVideoAd();
    return true;
  }catch{ return true; }
}
export async function buySupporter(){
  if(!active()) return false;
  try{
    await pu().purchaseProduct({productIdentifier: cfg.supporterProductId, productType: 'inapp'});
    return true;
  }catch{ return false; }
}
