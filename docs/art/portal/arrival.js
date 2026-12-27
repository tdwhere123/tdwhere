// Installed only in the site preview. A one-use picture covers the route's
// suspense gap, never the camera move. Storage is optional.
;(() => {
  const key='tdwhere:passage'
  let saved
  try {
    saved=JSON.parse(sessionStorage.getItem(key))
    sessionStorage.removeItem(key)
  }catch{return}
  if(!saved || location.pathname!==saved.path || Date.now()-saved.at>15000 ||
     matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const cover=new Image()
  cover.alt=''
  cover.id='passage-arrival'
  cover.setAttribute('aria-hidden','true')
  Object.assign(cover.style,{
    position:'fixed',inset:'0',width:'100%',height:'100%',objectFit:'cover',
    zIndex:2147483646,pointerEvents:'none',background:'#071428'
  })
  cover.src=saved.image
  document.body.prepend(cover)
  const watcher=new MutationObserver(reveal)
  watcher.observe(document.getElementById('root'),{childList:true,subtree:true})
  const fallback=setTimeout(remove,4500)
  function remove(){
    watcher.disconnect()
    clearTimeout(fallback)
    cover.remove()
  }
  function reveal(){
    if(!document.querySelector('#content > :not(.a-loading)'))return
    watcher.disconnect()
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!cover.animate){remove();return}
      cover.animate([{opacity:1},{opacity:0}],{
        duration:560,easing:'cubic-bezier(.36,0,.22,1)',fill:'forwards'
      }).finished.then(remove,remove)
    }))
  }
  reveal()
})()
