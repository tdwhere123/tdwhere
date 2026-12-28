import type { Plugin } from 'vite'

// The live site and the downloadable HTML use the same scene and template.
// Vite serves the textures and mesh buffers separately so they can be cached.
export function studio(): Plugin {
  return {
    name: 'tdwhere-studio',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!ctx.filename.endsWith('/docs/art/inside/shell.html')) return
        return html
          .replace(/data:font\/[^;]+;base64,@/g, '../window/')
          .replace('data:image/webp;base64,@portrait.webp', '../rest/phone.webp')
          .replace('data:image/webp;base64,@poster.webp', '../rest/poster.webp')
          .replace('@portraitWidth', '100vw')
          .replaceAll('https://tdwhere123.github.io/tdwhere/', '%BASE_URL%')
          .replace('https://github.com/tdwhere123/Exodus', '%BASE_URL%exodus')
          .replace('<head>', '<head><base target="_parent">')
          .replace('<script>/*APP*/</script>', '<script type="module" src="./site.js"></script>')
      },
    },
    load(id) {
      // The standalone esbuild loader supplies Uint8Array directly. Use the
      // same interface here without inlining the scans into the JS bundle.
      if (!id.endsWith('.bin') || !id.includes('/docs/art/')) return
      return `import url from "${'./' + id.split('/').pop()}?url"
        const response = await fetch(url)
        if (!response.ok) throw new Error("Mesh unavailable: " + url)
        export default new Uint8Array(await response.arrayBuffer())`
    },
  }
}
