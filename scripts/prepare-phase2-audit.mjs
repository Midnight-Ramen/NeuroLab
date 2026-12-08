import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

// Copy original audit assertions verbatim; platform wrappers never rewrite their contents.
const source = new URL('../docs/audits/phase-02/probes/', import.meta.url)
const destination = new URL('../logs/phase2-audit/', import.meta.url)
await mkdir(destination, { recursive: true })
const hashes = {}
for (const name of await readdir(source)) {
  if (!name.endsWith('.txt')) continue
  const bytes = await readFile(new URL(name, source))
  await writeFile(new URL(name.slice(0, -4), destination), bytes)
  hashes[name] = createHash('sha256').update(bytes).digest('hex')
}
await writeFile(new URL('probe-hashes.json', destination), JSON.stringify(hashes, null, 2) + '\n')
