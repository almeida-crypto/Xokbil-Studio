const { withProjectBuildGradle } = require('expo/config-plugins')

// En Windows, el ninja 1.10 que acompaña a CMake 3.22 falla con rutas de más de 260 caracteres y algunas
// librerías las generan. CMake 3.31.6 trae ninja 1.12, que sí las admite. En otros sistemas no cambia nada.
const cmake = '3.31.6'

module.exports = (config) => withProjectBuildGradle(config, (project) => {
  if (process.platform !== 'win32' || project.modResults.contents.includes(cmake)) return project
  const block = `subprojects {
  ["com.android.application", "com.android.library"].each { id ->
    plugins.withId(id) { android.externalNativeBuild.cmake.version = "${cmake}" }
  }
}

`
  // Va antes de los complementos de Expo: después, Gradle ya leyó la versión y no deja cambiarla.
  const anchor = 'apply plugin: "expo-root-project"'
  if (!project.modResults.contents.includes(anchor)) throw new Error('No se encontró dónde fijar la versión de CMake')
  project.modResults.contents = project.modResults.contents.replace(anchor, () => block + anchor)
  return project
})
