// npm run monetize -- --app ca-app-pub-XXXX~YYYY --rewarded ca-app-pub-XXXX/ZZZZ [--product supporter_pack]
// Without arguments it uses Google's public TEST ids, so you can try it safely first.
import fs from 'fs'; import {execSync} from 'child_process';
const a=Object.fromEntries(process.argv.slice(2).reduce((r,v,i,x)=>v.startsWith('--')?[...r,[v.slice(2),x[i+1]]]:r,[]));
const app=a.app||'ca-app-pub-3940256099942544~3347511713', rewarded=a.rewarded||'ca-app-pub-3940256099942544/5224354917', product=a.product||'supporter_pack';
execSync('npm i @capacitor-community/admob @capgo/native-purchases',{stdio:'inherit'});
fs.writeFileSync('src/monet.config.json',JSON.stringify({mode:'on',admobAppId:app,rewardedUnitId:rewarded,supporterProductId:product},null,2));
const mf='android/app/src/main/AndroidManifest.xml'; let x=fs.readFileSync(mf,'utf8');
x=x.replace(/\s*<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID"[^>]*\/>/,'');
x=x.replace('</application>',`    <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${app}"/>\n    </application>`);
if(!x.includes('com.android.vending.BILLING')) x=x.replace('<application',`<uses-permission android:name="com.android.vending.BILLING"/>\n    <application`);
fs.writeFileSync(mf,x);
console.log('Monetisation ON. Now: npm run build && npx cap sync android. Remember to update the Play Data safety form (ads, purchases) and docs/privacy.html.');
