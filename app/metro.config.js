const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

// La app comparte las consultas (apis/) y las reglas puras (front/src) con la web, que viven fuera de esta carpeta.
const repo = path.resolve(__dirname, '..')
const shared = [path.join(repo, 'apis'), path.join(repo, 'front', 'src')]
const config = getDefaultConfig(__dirname)

config.watchFolders = [...(config.watchFolders ?? []), ...shared]

// Las librerías que piden esos archivos salen siempre de app/node_modules: así no se mezclan dos versiones de React.
const fromApp = path.join(__dirname, 'package.json')
config.resolver.resolveRequest = (context, name, platform) => {
  const external = shared.some((folder) => context.originModulePath.startsWith(folder + path.sep)) && !name.startsWith('.')
  return context.resolveRequest(external ? { ...context, originModulePath: fromApp } : context, name, platform)
}

module.exports = config
