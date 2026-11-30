window.loadTribeRemote = async function(){
  try {
    const r = await fetch('/.netlify/functions/get-public-store', { signal: AbortSignal.timeout(2500) });
    if (!r.ok || r.status === 204) return null;
    const data = await r.json();
    if (!Array.isArray(data?.rooms) || !Array.isArray(data.products)) return null;
    const rooms = data.rooms.map(room => ({ ...room, tint: room.tint ?? room.panel_color, dept: room.dept ?? room.door_store }));
    const roomIds = new Set(rooms.map(room => room.id));
    const images = Array.isArray(data.images) ? [...data.images].sort((first, second) => first.sort_order - second.sort_order) : [];
    const products = data.products.map(product => ({
      ...product, room: product.room ?? product.room_id, colour: product.colour ?? product.color_hex,
      colourName: product.colourName ?? product.color_name, model: product.model ?? product.model_kind,
      image: product.image ?? product.photo_cutout_url, glb: product.glb ?? product.glb_url,
      desc: product.desc ?? product.description, gallery: product.gallery ?? images.filter(image => image.product_id === product.id).map(image => image.url),
    })).filter(product => roomIds.has(product.room));
    if (!products.length) return null;
    const settings = data.settings || {};
    return { rooms, products, settings: {
      ...settings, storeName: settings.storeName ?? settings.store_name,
      delivery: settings.delivery ?? {
        lat: settings.store_lat, lng: settings.store_lng, perKm: settings.price_per_km, baseFee: settings.base_fee,
        minFee: settings.min_fee, freeOver: settings.free_delivery_over, maxKm: settings.max_distance_km,
        roundTo: settings.rounding_step, roadFactor: settings.road_factor,
      },
    } };
  } catch (e) { return null; }
};
