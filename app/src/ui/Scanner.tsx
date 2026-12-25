import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRef, useState } from 'react'
import { Linking, Modal, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText, Button } from './kit'
import { brand, radius, space } from './theme'

/** Lee los códigos de las etiquetas con la cámara. Se queda abierto para escanear varias prendas. */
export function Scanner({ onCode, onClose }: { onCode: (code: string) => string; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const [permission, ask] = useCameraPermissions()
  const [notice, setNotice] = useState('Apunta al código de la etiqueta.')
  const last = useRef({ code: '', at: 0 })

  function read(code: string) {
    // La cámara lee el mismo código muchas veces por segundo; repetirlo exige una pausa.
    const now = Date.now()
    const repeated = last.current.code === code && now - last.current.at < 1800
    if (!repeated) setNotice(onCode(code))
    last.current = { code, at: now }
  }

  return <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <View style={styles.screen}>
      {permission?.granted ? <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['code128', 'qr'] }}
        onBarcodeScanned={({ data }) => read(data)} /> : null}
      {permission?.granted && <View pointerEvents="none" style={styles.frame} />}
      <View style={[styles.panel, { paddingBottom: insets.bottom + space.l }]}>
        {permission && !permission.granted ? <>
          <AppText color={brand.sand}>Para leer códigos, permite usar la cámara. También puedes buscar la prenda por su código.</AppText>
          <Button label={permission.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'} onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())} />
        </> : <AppText variant="strong" color={brand.sand} accessibilityLiveRegion="assertive">{notice}</AppText>}
        <Button kind="secondary" label="Listo" onPress={onClose} />
      </View>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', justifyContent: 'flex-end' },
  frame: { position: 'absolute', top: '26%', left: '10%', right: '10%', height: 180, borderWidth: 3, borderColor: brand.jade, borderRadius: radius.m },
  panel: { backgroundColor: brand.forest, padding: space.l, gap: space.m, borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l },
})
