/** Bentuk respon /api/capture, sukses maupun error, supaya Shortcut selalu bisa tampilkan notif. */
export type CaptureResponseBody = {
  status: 'draft' | 'duplicate' | 'needs_review' | 'error'
  title: string
  body: string
}

export type CaptureRequest = {
  text: string
  capturedAt: string | null
}
