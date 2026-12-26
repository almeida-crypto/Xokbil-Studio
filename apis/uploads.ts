/** Archivo listo para subir: el navegador entrega un `File` y la app nativa, los bytes leídos del celular. */
export type UploadFile = { type: string } & (Blob | { bytes: ArrayBuffer })

export function uploadBody(file: UploadFile): Blob | ArrayBuffer {
  return 'bytes' in file && file.bytes instanceof ArrayBuffer ? file.bytes : file as Blob
}
