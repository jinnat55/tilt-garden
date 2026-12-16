# Tilt Garden — প্লে স্টোরে তোলার ধাপ

## ১. ফোনে টেস্ট করুন
1. GitHub-এ একটা নতুন রিপো বানান (যেমন `tilt-garden`) এবং এই ফোল্ডারের সব ফাইল আপলোড করুন, `.github` ফোল্ডারসহ।
2. রিপোর **Actions** ট্যাবে বিল্ড শেষ হলে `tilt-garden-test-apk` নামান, ফোনে ইনস্টল করে খেলুন।

## ২. সাইনিং কী (একবারই)
আপনার পিসিতে (Java লাগবে):

    keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
    certutil -encode upload.jks upload.b64

`upload.b64`-এর প্রথম ও শেষ লাইন (BEGIN/END) বাদ দিন। রিপোর Settings > Secrets and variables > Actions-এ দুটো secret দিন:
`KEYSTORE_BASE64` (ওই লেখা) এবং `KEYSTORE_PASSWORD` (কী বানানোর সময় দেওয়া পাসওয়ার্ড)।
`upload.jks` আর পাসওয়ার্ড নিরাপদে রাখুন, রিপোতে তুলবেন না।
তারপর Actions থেকে আবার বিল্ড চালান, `tilt-garden-play-aab` পাবেন।

## ৩. Play Console
- ডেভেলপার অ্যাকাউন্ট (একবারের ফি ২৫ ডলার) ও পরিচয় যাচাই।
- স্টোরের লেখা: `store/listing.md`; আইকন, ব্যানার, স্ক্রিনশট: `store/` ফোল্ডার।
- `docs/privacy.html`-এ নিজের ইমেইল বসিয়ে অনলাইনে রাখুন (যেমন GitHub Pages), লিংকটা Play Console-এ দিন।
- ১৩ নভেম্বর ২০২৩-এর পরের ব্যক্তিগত অ্যাকাউন্ট হলে: আগে closed testing, কমপক্ষে ১২ জন টেস্টার টানা ১৪ দিন। তারপর production-এর আবেদন।

## কোড
`src/` গেম, `npm run build` দিলে `www/index.html` তৈরি হয়। `npm run levels` নতুন করে লেভেল বানায়।
