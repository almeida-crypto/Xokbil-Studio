import * as Haptics from 'expo-haptics'
import { Alert, ToastAndroid } from 'react-native'
import { businessError } from '../../../apis/businessError'

export const toast = (message: string) => ToastAndroid.show(message, ToastAndroid.LONG)

export function success(message: string) {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  toast(message)
}

/** Mensaje del servidor o, si no hay, el general de la pantalla. */
export const failureText = (failure: unknown, fallback: string) => businessError(failure) ?? fallback

export function confirm(title: string, detail: string, action: string, run: () => void) {
  Alert.alert(title, detail, [{ text: 'Volver', style: 'cancel' }, { text: action, style: 'destructive', onPress: run }], { cancelable: true })
}
