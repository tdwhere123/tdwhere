import workbench from '@/assets/projects/exodus/workbench.bin?url'

// All three scenes use one decompression for the lifetime of this page.
async function openDesk() {
  const response = await fetch(workbench)
  if (!response.ok || !response.body) throw new Error('Exodus desk unavailable')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text()
}

export function createSession() {
  let document: Promise<string> | undefined
  return () => {
    document ??= openDesk().catch(error => { document = undefined; throw error })
    return document
  }
}
