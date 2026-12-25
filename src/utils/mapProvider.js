import { GOOGLE_MAPS_API_KEY } from '../config'

// 球館地圖的底圖。有填 Google 金鑰就用 Google 地圖；沒填、載入失敗或金鑰被拒時
// 改用 OpenStreetMap，地圖頁不會整頁空白。
//
// 兩種底圖都回傳同一組操作：
//   setMarkers(list)              list: [{ id, name, lat, lng, kind, count, selected }]
//   setHere(point | null)         使用者的位置
//   fit(points, padding)          把所有點帶進畫面，padding: { top, right, bottom, left }
//   focus(point, zoom, padding)   移到某一點，zoom 為 null 時維持目前縮放
//   destroy()

const CENTER = { lat: 25.03, lng: 121.4 }
const COLORS = { public: '#2563eb', private: '#b45309', course: '#047857' }

const zIndexOf = (m) => (m.selected ? 2000 : m.count > 0 ? 1000 : 1)

let googlePromise = null

function loadGoogle() {
  if (!googlePromise) {
    googlePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const params = new URLSearchParams({
        key: GOOGLE_MAPS_API_KEY,
        v: 'weekly',
        language: 'zh-TW',
        region: 'TW',
        loading: 'async',
        callback: '__onGoogleMaps',
      })
      window.__onGoogleMaps = () => resolve(window.google.maps)
      script.src = `https://maps.googleapis.com/maps/api/js?${params}`
      script.async = true
      script.onerror = () => {
        googlePromise = null
        script.remove()
        reject(new Error('Google 地圖載入失敗'))
      }
      document.head.append(script)
    })
  }
  return googlePromise
}

function createGoogle(maps, el, onSelect) {
  const map = new maps.Map(el, {
    center: CENTER,
    zoom: 10,
    gestureHandling: 'greedy', // 滿版地圖沒有頁面可捲，單指就能移動
    mapTypeControl: false,
    fullscreenControl: false,
    clickableIcons: false,
  })
  let markers = []
  let me = null
  const clear = () => {
    markers.forEach((m) => {
      maps.event.clearInstanceListeners(m)
      m.setMap(null)
    })
    markers = []
  }
  return {
    setMarkers(list) {
      clear()
      markers = list.map((m) => {
        const marker = new maps.Marker({
          map,
          position: { lat: m.lat, lng: m.lng },
          title: m.name,
          zIndex: zIndexOf(m),
          label:
            m.count > 0
              ? { text: String(m.count), color: '#fff', fontSize: '13px', fontWeight: '700' }
              : undefined,
          icon: {
            path: maps.SymbolPath.CIRCLE,
            scale: m.count > 0 ? 16 : 10,
            fillColor: m.count > 0 ? COLORS.course : COLORS[m.kind],
            fillOpacity: 1,
            strokeColor: m.selected ? '#0f172a' : '#fff',
            strokeWeight: m.selected ? 4 : 2,
          },
        })
        marker.addListener('click', () => onSelect(m.id))
        return marker
      })
    },
    setHere(point) {
      me?.setMap(null)
      me = point
        ? new maps.Marker({
            map,
            position: point,
            title: '你的位置',
            zIndex: 3000,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: '#e11d48',
              fillOpacity: 1,
              strokeColor: '#fff',
              strokeWeight: 3,
            },
          })
        : null
    },
    fit(points, padding) {
      const bounds = new maps.LatLngBounds()
      points.forEach((p) => bounds.extend(p))
      // 只有一兩個點時不要放到最大
      map.setOptions({ maxZoom: 14 })
      map.fitBounds(bounds, padding)
      maps.event.addListenerOnce(map, 'idle', () => map.setOptions({ maxZoom: null }))
    },
    focus(point, zoom, padding) {
      map.setOptions({ maxZoom: null })
      if (zoom) map.setZoom(zoom)
      map.setCenter(point)
      map.panBy((padding.right - padding.left) / 2, (padding.bottom - padding.top) / 2)
    },
    destroy() {
      clear()
      me?.setMap(null)
      maps.event.clearInstanceListeners(map)
      el.replaceChildren()
    },
  }
}

async function createLeaflet(el, onSelect) {
  const [{ default: L }] = await Promise.all([
    import('leaflet'),
    import('leaflet/dist/leaflet.css'),
  ])
  const map = L.map(el, { zoomControl: false }).setView(CENTER, 10)
  L.control.zoom({ position: 'bottomright' }).addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者',
  }).addTo(map)
  const layer = L.layerGroup().addTo(map)
  let me = null
  return {
    setMarkers(list) {
      layer.clearLayers()
      for (const m of list) {
        const classes = ['venue-pin', `venue-pin--${m.kind}`]
        if (m.count > 0) classes.push('venue-pin--course')
        if (m.selected) classes.push('venue-pin--selected')
        const size = m.count > 0 ? 34 : 22
        L.marker([m.lat, m.lng], {
          icon: L.divIcon({
            className: '',
            html: `<span class="${classes.join(' ')}">${m.count > 0 ? m.count : ''}</span>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          }),
          title: m.name,
          alt: m.name,
          zIndexOffset: zIndexOf(m),
        })
          .on('click', () => onSelect(m.id))
          .addTo(layer)
      }
    },
    setHere(point) {
      me?.remove()
      me = point
        ? L.marker([point.lat, point.lng], {
            icon: L.divIcon({
              className: '',
              html: '<span class="venue-here"></span>',
              iconSize: [18, 18],
              iconAnchor: [9, 9],
            }),
            title: '你的位置',
            alt: '你的位置',
            interactive: false,
            zIndexOffset: 3000,
          }).addTo(map)
        : null
    },
    fit(points, padding) {
      map.fitBounds(
        points.map((p) => [p.lat, p.lng]),
        {
          paddingTopLeft: [padding.left, padding.top],
          paddingBottomRight: [padding.right, padding.bottom],
          maxZoom: 14,
          animate: false,
        },
      )
    },
    focus(point, zoom, padding) {
      const z = zoom || map.getZoom()
      const center = map
        .project([point.lat, point.lng], z)
        .add([(padding.right - padding.left) / 2, (padding.bottom - padding.top) / 2])
      map.setView(map.unproject(center, z), z)
    },
    destroy() {
      map.remove()
    },
  }
}

// onReady 會在底圖可用時呼叫；Google 金鑰事後被拒時會再呼叫一次，換成備用底圖。
// 回傳清除函式。
export function mountMap(el, { onSelect, onReady }) {
  let alive = true
  let current = null

  const use = (provider) => {
    if (!alive) {
      provider.destroy()
      return
    }
    current = provider
    onReady(provider)
  }
  const useBackup = async () => {
    current?.destroy()
    current = null
    use(await createLeaflet(el, onSelect))
  }
  const start = async () => {
    if (!GOOGLE_MAPS_API_KEY) return useBackup()
    // 金鑰無效、網域不符或沒開啟計費時，Google 會呼叫這個固定名稱的函式。
    window.gm_authFailure = () => {
      window.__googleMapsRejected = true
      if (alive) useBackup().catch(console.error)
    }
    if (window.__googleMapsRejected) return useBackup()
    try {
      const maps = await loadGoogle()
      if (alive) use(createGoogle(maps, el, onSelect))
    } catch (err) {
      console.error(err)
      if (alive) await useBackup()
    }
  }
  start().catch(console.error)

  return () => {
    alive = false
    current?.destroy()
    current = null
  }
}
