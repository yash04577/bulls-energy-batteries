/**
 * Hands a blob to the browser as a file download.
 *
 * Needed because the API is authenticated with a bearer token: a plain
 * `<a download href="...">` sends no `Authorization` header, so the file has
 * to be fetched in JavaScript and then given to the browser this way.
 *
 * The object URL is revoked straight after the click. It is released on the
 * next tick rather than immediately, because Safari reads the URL
 * asynchronously after the click handler returns and revoking too early gives
 * an empty file.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()

  setTimeout(() => URL.revokeObjectURL(url), 0)
}
