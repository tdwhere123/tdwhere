const files = import.meta.glob(['../cube-light/assets/*.webp','../cube-blue/assets/*.webp'], {
  eager: true, query: '?url', import: 'default',
})
export default Object.fromEntries(Object.entries(files).map(([path, url]) => [
  path.split('/').pop().slice(0, -5), url,
]))
