// Keep the poster and direct project links usable even when 3D cannot start.
import('../rest/viewer.js').catch(error => {
  document.body.classList.add('failed')
  console.error(error)
})
