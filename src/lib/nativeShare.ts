// Android's own share sheet. The app's WebView has no Web Share API and ignores downloads, so links and the
// final-score picture go through Capacitor. Loaded only inside the app (import() behind isNative()).
import { registerPlugin } from '@capacitor/core'
import { Share } from '@capacitor/share'

/** Our own few lines of Java (android/app/.../PictureCachePlugin.java). */
const PictureCache = registerPlugin<{ save(o: { name: string; data: string }): Promise<{ uri: string }> }>('PictureCache')

/** Closing the sheet without picking an app is not an error. */
const canceled = (e: unknown) => /cancel/i.test(e instanceof Error ? e.message : String(e))

export async function shareLink(data: { title: string; text: string; url: string }): Promise<void> {
  try {
    await Share.share(data)
  } catch (e) {
    if (!canceled(e)) throw e
  }
}

const base64 = (file: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] ?? '')
    r.onerror = () => no(r.error)
    r.readAsDataURL(file)
  })

/** The picture goes into the app's cache (Android clears it), then to the app the fan picks. */
export async function shareFile(file: File, title: string): Promise<void> {
  const { uri } = await PictureCache.save({ name: file.name, data: await base64(file) })
  try {
    await Share.share({ title, files: [uri] })
  } catch (e) {
    if (!canceled(e)) throw e
  }
}
