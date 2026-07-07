import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const manifest = JSON.parse(
  await readFile(resolve(root, 'dist/manifest.json'), 'utf8'),
)
const contentScriptPath = manifest.content_scripts?.[0]?.js?.[0]

if (manifest.manifest_version !== 3 || typeof contentScriptPath !== 'string') {
  throw new Error('The built Manifest V3 content-script declaration is missing.')
}

const contentScript = await readFile(resolve(root, 'dist', contentScriptPath), 'utf8')
if (/^\s*(?:import|export)\s/m.test(contentScript)) {
  throw new Error(
    'The manifest content script contains ES-module syntax. It must be a self-contained classic script.',
  )
}

console.log(`Verified classic content script: ${contentScriptPath}`)
