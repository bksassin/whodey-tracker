/**
 * The Android app's "Tip the developer" row (More). It opens the website's /tip page in the phone's
 * browser; the app itself never shows Stripe links.
 *
 * Off until the app is approved on Google Play. Google's Payments policy FAQ treats a tip as a
 * peer-to-peer payment (no Play billing) only when 100% goes to the developer and it unlocks
 * nothing: keep the wording to "tip", never "donation", and never tie a tip to anything in the app.
 * https://support.google.com/googleplay/android-developer/answer/10281818
 */
export const APP_TIP_ROW = false
