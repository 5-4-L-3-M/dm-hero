/** Is there nothing behind the thing in the picture? True when at least two corners are see-through. */
export async function isCutout(file: File): Promise<boolean> {
  if (!['image/png', 'image/webp'].includes(file.type)) return false
  try {
    const bitmap = await createImageBitmap(file)
    const size = 32
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
    const pen = canvas.getContext('2d', { willReadFrequently: true })!
    pen.drawImage(bitmap, 0, 0, size, size)
    bitmap.close()
    const { data } = pen.getImageData(0, 0, size, size)
    return [0, size - 1, size * (size - 1), size * size - 1].filter(i => data[i * 4 + 3]! < 20).length >= 2
  }
  catch {
    return false
  }
}
