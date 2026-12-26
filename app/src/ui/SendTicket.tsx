import { useState } from 'react'
import { Share } from 'react-native'
import { ticketPhone } from '../../../front/src/domain/tickets'
import { openWhatsApp } from '../lib/shops'
import { Card, Field } from './form'
import { Button } from './kit'

/** Abre WhatsApp con el ticket escrito para el número del cliente. Quien atiende lo revisa y lo envía. */
export function SendTicket({ phone = '', text }: { phone?: string; text: string }) {
  const [value, setValue] = useState(phone)
  const [error, setError] = useState('')
  function send() {
    const digits = ticketPhone(value)
    if (digits) void openWhatsApp(digits, text)
    else setError('Escribe el teléfono del cliente con 10 dígitos.')
  }
  return <Card title="Enviar ticket al cliente" picture="ticket">
    <Field label="WhatsApp del cliente (10 dígitos)" value={value} onChangeText={(next) => { setValue(next); setError('') }} error={error} keyboardType="phone-pad" maxLength={20} />
    <Button icon="share" label="Enviar por WhatsApp" onPress={send} />
    <Button kind="secondary" label="Compartir de otra forma" onPress={() => void Share.share({ message: text })} />
  </Card>
}
