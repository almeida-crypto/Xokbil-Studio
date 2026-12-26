import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

export type PickedFile = { uri: string; type: string; size: number }

const measure = (uri: string, type: string): PickedFile => ({ uri, type, size: new File(uri).size ?? 0 })

/** Elige una foto con el selector del celular y la reduce: sube rápido y sin gastar tantos datos. */
export async function pickPhoto(from: 'library' | 'camera' = 'library'): Promise<PickedFile | undefined> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Permite usar la cámara en los ajustes del celular o elige una foto guardada.')
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 }
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options))
  const photo = result.assets?.[0]
  if (!photo) return undefined
  const limit = 1600
  const edit = ImageManipulator.manipulate(photo.uri)
  if (Math.max(photo.width, photo.height) > limit) edit.resize(photo.width >= photo.height ? { width: limit } : { height: limit })
  const saved = await (await edit.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 })
  return measure(saved.uri, 'image/jpeg')
}

export async function pickPdf(): Promise<PickedFile | undefined> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true })
  const document = result.assets?.[0]
  return document && measure(document.uri, 'application/pdf')
}

/** Bytes del archivo, como los espera la subida. */
export async function readFile({ uri, type }: PickedFile) {
  return { type, bytes: await new File(uri).arrayBuffer() }
}
