/* Inline pagoda. This classic script and model.js work from file:// and HTTP.
 * Model units are metres. World +Z is up, the south elevation faces +Y.
 */
(function () {
  'use strict'
  const source = new URL('model.js', document.currentScript.src).href
  const front = Math.atan2(11, 170)
  const tilt = Math.atan2(11, Math.hypot(11, 170))
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
  let assets

  async function load() {
    await new Promise((resolve, reject) => {
      const tag = document.createElement('script')
      tag.src = source
      tag.onload = () => { tag.remove(); resolve() }
      tag.onerror = () => { tag.remove(); reject(Error('未能读取本地木塔模型')) }
      document.head.appendChild(tag)
    })
    const [T, records, encoded] = window.__yingPagodaData
    delete window.__yingPagodaData
    let compressed
    if (Uint8Array.fromBase64) compressed = Uint8Array.fromBase64(encoded)
    else {
      const s = atob(encoded)
      compressed = new Uint8Array(s.length)
      for (let n = 0; n < s.length; n++) compressed[n] = s.charCodeAt(n)
    }
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
    const bytes = await new Response(stream).arrayBuffer()
    return { T, records, bytes }
  }

  function build(T, records, bytes, scene, shared) {
    let offset = 0
    function take(Type, count) {
      const result = new Type(bytes, offset, count)
      offset += result.byteLength
      return result
    }
    const mats = new Map()
    function surface(tier, kind) {
      const key = tier + kind
      if (mats.has(key)) return mats.get(key)
      const mat = new T.MeshLambertMaterial({
        map: shared.atlas, side: T.DoubleSide, vertexColors: true
      })
      // The cut travels in screen coordinates. Its depth plane follows the
      // viewer's azimuth, leaving the central sculptures intact in section.
      mat.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, {
          pageCut: shared.cut, sectionDirection: shared.direction, focusTier: shared.tier,
          actualTier: { value: tier }, cutTimber: { value: kind === 'statue' || kind === 'steps' ? 0 : 1 },
          chamber: { value: kind === 'statue' ? 2 : kind === 'inside' ? 1 : 0 }
        })
        shader.vertexShader = [
          'varying vec3 pagodaWorld;',
          shader.vertexShader.replace('#include <project_vertex>', [
            '#include <project_vertex>',
            'pagodaWorld = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;'
          ].join('\n'))
        ].join('\n')
        shader.fragmentShader = [
          'varying vec3 pagodaWorld;',
          'uniform float pageCut, focusTier, actualTier, cutTimber, chamber;',
          'uniform vec2 sectionDirection;',
          shader.fragmentShader.replace('#include <clipping_planes_fragment>', [
            '#include <clipping_planes_fragment>',
            'if (gl_FragCoord.x < pageCut && cutTimber > 0.5 && dot(pagodaWorld.xy, sectionDirection) > 0.18) discard;'
          ].join('\n')).replace('#include <color_fragment>', [
            '#include <color_fragment>',
            'diffuseColor.rgb *= vColor.rgb;'
          ].join('\n')).replace('#include <opaque_fragment>', [
            'outgoingLight += diffuseColor.rgb * (0.034 + chamber * 0.19);',
            'if (focusTier > 0.5) {',
            '  if (abs(focusTier - actualTier) < 0.4) outgoingLight = outgoingLight*vec3(1.24,1.13,1.03) + vec3(0.055,0.017,0.002);',
            '  else outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight,vec3(.299,.587,.114))),.82)*.54;',
            '}',
            '#include <opaque_fragment>'
          ].join('\n'))
        ].join('\n')
      }
      mats.set(key,mat)
      return mat
    }
    const matrix = new T.Matrix4()
    for (const [tier,kind,angles,count,size] of records) {
      const g = new T.BufferGeometry()
      const raw = take(Int16Array,count*3)
      const positions = new Float32Array(raw.length)
      for (let i = 0; i < raw.length; i += 3) {
        positions[i] = raw[i]/800
        positions[i+1] = raw[i+1]/800
        positions[i+2] = raw[i+2]/800 + 34
      }
      g.setAttribute('position',new T.BufferAttribute(positions,3))
      g.setAttribute('normal',new T.BufferAttribute(take(Int8Array, count * 3),3,true))
      g.setAttribute('color',new T.BufferAttribute(take(Uint8Array, count * 3),3,true))
      g.setAttribute('uv',new T.BufferAttribute(take(Uint16Array, count * 2),2,true))
      g.setIndex(new T.BufferAttribute(take(count < 65536 ? Uint16Array : Uint32Array, size),1))
      g.computeBoundingBox()
      offset = (offset + 3) & ~3
      const mesh = new T.InstancedMesh(g, surface(tier,kind), angles.length)
      angles.forEach((angle,i) => mesh.setMatrixAt(i,matrix.makeRotationZ(angle*Math.PI/4)))
      mesh.userData = { tier, kind }
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
    }
    const rgb = take(Uint8Array,2048*2048*3)
    const rgba = new Uint8Array(2048*2048*4)
    for (let i=0,j=0; i<rgb.length; i+=3,j+=4) {
      rgba[j] = rgb[i]
      rgba[j+1] = rgb[i+1]
      rgba[j+2] = rgb[i+2]
      rgba[j+3] = 255
    }
    const map = shared.atlas
    map.image = { data: rgba, width: 2048, height: 2048 }
    map.colorSpace = T.SRGBColorSpace
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.generateMipmaps = true
    map.needsUpdate = true
    return [...scene.children]
  }

  window.mountPagoda = function mountPagoda(canvas, hooks = {}) {
    const state = { turn:0, pitch:0, zoom:1, spread:0, cut:0, tier:-1 }
    let renderer, scene, camera, shared, meshes, sun, sizeWatcher
    let frame=0, dead=false, ready=false, shaderFailure, shadowWidth=0, maxPixels=1700000
    let lastW=0, lastH=0, needsPaint=true, shadowTimer
    let pointer=null, raycaster
    // The parent owns drag, pointer capture and the 4 px drag threshold.
    // Listen passively, then pick only a stationary primary press on visible geometry.
    function startPress(e) {
      pointer = ready && e.isPrimary && e.button===0 ? { id:e.pointerId, x:e.clientX, y:e.clientY } : null
    }
    function checkPress(e) {
      if (pointer && (pointer.id!==e.pointerId || Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)>=4)) pointer=null
    }
    function cancelPress() { pointer=null }
    function endPress(e) {
      checkPress(e)
      if (!pointer || dead) return
      pointer=null
      const rect=canvas.getBoundingClientRect()
      const x=(e.clientX-rect.left)/rect.width
      const y=(e.clientY-rect.top)/rect.height
      if (x<0 || x>1 || y<0 || y>1) return
      raycaster.setFromCamera({x:x*2-1,y:1-y*2},camera)
      for (const mesh of meshes) if (mesh.visible) {
        // Screen-space exclusion by the actual tier bounds keeps picking
        // responsive at high zoom and avoids testing unrelated storeys.
        if (!mesh.boundingBox) mesh.computeBoundingBox()
      }
      const candidates=meshes.filter(m=>m.visible && raycaster.ray.intersectsBox(m.boundingBox.clone().translate(m.position)))
      const axis=shared.direction.value
      for (const hit of raycaster.intersectObjects(candidates,false)) {
        const {tier,kind}=hit.object.userData
        if (x<state.cut && kind!=='statue' && kind!=='steps' && axis.x*hit.point.x+axis.y*hit.point.y>.18) continue
        if (tier>=1 && tier<=9) hooks.onPick(tier)
        break
      }
    }
    const listeners = {pointerdown:startPress,pointermove:checkPress,pointerup:endPress,pointercancel:cancelPress}
    function dimensions() {
      const w = canvas.clientWidth || 1
      const h = canvas.clientHeight || 1
      const angle = front + state.turn
      const pitch = tilt + state.pitch
      const depth = Math.max(72 + state.spread*51, 44*h/w) / state.zoom
      return { w,h,depth, mid:34 + 25.5*state.spread,
        a:Math.sin(angle), b:Math.cos(angle), c:Math.cos(pitch), d:Math.sin(pitch) }
    }
    function project(x,y,z,tier=0) {
      const { w,h,depth,mid,a,b,c,d }=dimensions()
      return { x:w/2 + (a*y-b*x)*h/depth,
               y:h/2 - ((z + tier*5.1*state.spread - mid)*c - (a*x+b*y)*d)*h/depth }
    }
    function queue() {
      needsPaint=true
      if (!dead && !frame && meshes) frame=requestAnimationFrame(render)
    }
    function render() {
      frame = 0
      if (dead || !needsPaint || !canvas.clientWidth || !canvas.clientHeight) return
      try {
        needsPaint=false
        const { w,h,depth,mid,a,b,c,d }=dimensions()
        const ratio=Math.min(devicePixelRatio || 1, 2, Math.sqrt(maxPixels/(w*h)))
        const width=Math.max(1,Math.round(w*ratio)), height=Math.max(1,Math.round(h*ratio))
        if (width!==lastW || height!==lastH) {
          renderer.setSize(width,height,false)
          lastW=width
          lastH=height
        }
        shared.cut.value=width*state.cut
        shared.direction.value.set(a,b)
        shared.tier.value=state.tier
        const half=depth/2
        Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half})
        camera.position.set(170*a*c,170*b*c,mid+170*d)
        camera.lookAt(0,0,mid)
        camera.updateProjectionMatrix()
        const exploded=state.spread>0.001
        for (const mesh of meshes) {
          const {kind,tier}=mesh.userData
          mesh.position.z=tier*state.spread*5.1
          switch (kind) {
            case 'inside':
            case 'statue':mesh.visible=exploded || state.cut>0;break
            case 'steps':mesh.visible=!exploded && state.cut>0;break
            case 'cable':mesh.visible=!exploded;break
          }
        }
        if (shadowWidth && renderer.shadowMap.needsUpdate) {
          const sh=sun.shadow.camera
          const reach=39+state.spread*24
          Object.assign(sh,{left:-39,right:39,top:reach,bottom:-reach})
          sh.updateProjectionMatrix()
          sun.position.z=mid+56
          sun.target.position.z=mid
        }
        renderer.render(scene,camera)
        if (shaderFailure) throw shaderFailure
        if (!ready) { ready=true; hooks.onReady?.() }
      } catch (error) { failed(error) }
    }
    function set(update={}) {
      if (dead) return
      let dirty=false
      for (const key of Object.keys(state)) {
        if (!Number.isFinite(update[key])) continue
        let n=update[key]
        if (key==='spread' || key==='cut') n=clamp(n,0,1)
        if (key==='pitch') n=clamp(n,-1.55,1.50)
        if (key==='zoom') n=clamp(n,.05,32)
        if (n===state[key]) continue
        if (key==='spread' && shadowWidth) {
          clearTimeout(shadowTimer)
          shadowTimer=setTimeout(()=> {
            if (dead) return
            renderer.shadowMap.needsUpdate=true
            queue()
          },105)
        }
        dirty=true
        state[key]=n
      }
      if (dirty || !ready) queue()
    }
    function dispose() {
      if (dead) return
      dead=true
      cancelAnimationFrame(frame)
      clearTimeout(shadowTimer)
      sizeWatcher?.disconnect()
      window.removeEventListener('resize',queue)
      canvas.removeEventListener('webglcontextlost',lost)
      for (const [name,fn] of Object.entries(listeners)) canvas.removeEventListener(name,fn)
      for (const mesh of meshes || []) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
      shared?.atlas.dispose()
      sun?.shadow.dispose()
      renderer?.dispose()
      scene=meshes=camera=renderer=shared=sun=null
    }
    function failed(error) {
      if (dead) return
      dispose()
      hooks.onError?.(error)
    }
    function lost() { failed(Error('三维上下文已丢失')) }
    async function init() {
      if (!window.WebGLRenderingContext || !window.DecompressionStream) throw Error('浏览器缺少 WebGL 或解压能力')
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'})
      if (!gl) throw Error('未启用 WebGL 2')
      canvas.addEventListener('webglcontextlost',lost)
      const {T,records,bytes}=await (assets ||= load())
      if (dead) return
      renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
      renderer.setClearColor(0,0)
      renderer.debug.onShaderError=ctx=>{shaderFailure=Error('木塔着色器无法在此设备上编译')}
      scene=new T.Scene()
      camera=new T.OrthographicCamera(-22,22,36,-36,.1,400)
      camera.up.set(0,0,1)
      const info=gl.getExtension('WEBGL_debug_renderer_info')
      const software=info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      const slow=software || navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4
      if (slow) maxPixels=660000
      shared={cut:{value:0},tier:{value:-1},direction:{value:new T.Vector2()},atlas:new T.DataTexture()}
      meshes=build(T,records,bytes,scene,shared)
      if (typeof hooks.onPick==='function') {
        raycaster=new T.Raycaster()
        for (const [name,fn] of Object.entries(listeners)) canvas.addEventListener(name,fn,{passive:true})
      }
      sun=new T.DirectionalLight(0xffefd9,slow?2.46:3.12)
      sun.position.set(-68,68,90)
      sun.target.position.set(0,0,34)
      if (!slow) {
        shadowWidth=2048
        renderer.shadowMap.enabled=true
        renderer.shadowMap.autoUpdate=false
        renderer.shadowMap.needsUpdate=true
        renderer.shadowMap.type=T.PCFSoftShadowMap
        sun.castShadow=true
        sun.shadow.mapSize.set(shadowWidth,shadowWidth)
        sun.shadow.normalBias=.032
        sun.shadow.bias=-.00011
        sun.shadow.camera.near=3
        sun.shadow.camera.far=220
      }
      const sky=new T.HemisphereLight(0xe9f1ff,0xe3c5ac,1.28)
      sky.position.set(0,0,1)
      const edge=new T.DirectionalLight(0xffebd5,1.13)
      edge.position.set(35,-70,45)
      const fill=new T.DirectionalLight(0xffe0c0,.28)
      fill.position.set(14,58,3)
      scene.add(sun,sun.target,sky,edge,fill)
      sizeWatcher=new ResizeObserver(queue)
      sizeWatcher.observe(canvas)
      window.addEventListener('resize',queue)
      queue()
    }
    Promise.resolve().then(init).catch(failed)
    return {set,project,dispose}
  }
})()

