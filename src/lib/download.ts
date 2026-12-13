export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name.replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, '').trim().slice(0, 60) + '.mp4'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
