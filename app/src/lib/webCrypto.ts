import * as Crypto from 'expo-crypto'

// React Native no incluye Web Crypto. Las consultas compartidas la usan para crear identificadores
// y el acceso con Google, para proteger el código que devuelve el navegador.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      getRandomValues: Crypto.getRandomValues,
      randomUUID: Crypto.randomUUID,
      subtle: { digest: (name: string, data: BufferSource) => Crypto.digest(name as Crypto.CryptoDigestAlgorithm, data) },
    },
  })
}

export const newId = () => Crypto.randomUUID()
