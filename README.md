# Tribe virtual store

A 3D boutique you walk through: a branded entrance, a showroom with glass walls, a garden outside, plants and a wooden floor, a wall for each category, a product view with a "More views" pop-up, a bag that flies in, ordering over WhatsApp, and an admin panel that turns your product photos into 3D. Browsers that cannot render the 3D showroom open a simpler product catalog instead.

## Put it online
Upload the whole folder to any static host. Easiest: drag the folder onto https://app.netlify.com/drop (GitHub Pages and Vercel work too). To try it on your computer, open the folder in a terminal and run `npx serve`, then open the address it prints.

## Admin panel (`admin.html`)
Open `yoursite/admin.html`.
- **Rooms**: add, rename, reorder and delete rooms. Pick a layout (hanging rail, pegs or shelf) and the colour of the wall panel.
- **Products**: name, price, room, colour, sizes, description, details, extra photos for "More views".
- **Photo to 3D**: set *How it looks in 3D* to "My own photo", choose a picture, and the tool removes the background and inflates the item into a real 3D shape. Use the sliders for background removal, edge softness, thickness, roundness and fabric relief, and turn the 3D preview with your mouse. If some background is left over, click it on the cut-out.
- **Ready-made 3D models**: under the same option you can upload a `.glb` file instead.
- **Door stores**: tick *Door store* on a room (for example Shoes) and the room gets a small "Browse all shoes" button. It sends the camera to the brown doors on the Stores wall, opens the door and walks the customer into a bigger room with every product of that room on racks. It switches on by itself when a wall is full, so you can add as many products as you like.
- **Settings**: store name, WhatsApp number, currency, and delivery pricing (see below).
- **Publish**: preview your changes, then download an update zip.

How publishing works: the admin saves your edits as a draft in your browser. Click **Download update**, unzip it into your website folder (the `data` folder is replaced), and upload the folder again. Visitors then see your changes. The admin cannot change a live website by itself, because this is a plain static site with no server. If you want one-click publishing later, the next step is to connect a small database such as Supabase.

Tip: you can leave `admin.html` out of the folder you upload and keep it on your own computer.

## Orders, location and delivery
When a customer orders, the bag asks them to share their location. The WhatsApp message then contains their order, the delivery fee and a Google Maps link to where they are. If they block location, they can paste a Google Maps link instead.

Set it up in **Admin > Settings**:
- your store location (type it, paste a Google Maps link, or use your current location)
- price per kilometre, plus an optional base fee, minimum fee, free-delivery limit, maximum distance and rounding
- your currency (for example UGX) and WhatsApp number

The distance is measured by road using a free online routing service (OSRM). If that service can't be reached, the store uses the straight-line distance times your road factor (1.3 by default) so the customer still gets a price. Customers can also choose Pickup, which has no delivery fee.

## Tips for the best 3D from a photo
- Photograph the item on a plain, evenly lit background (white or light grey is best), front on, filling the frame.
- A photo becomes a thick, rounded 3D shape that looks right from the front and turns well to each side. It is not a full scan: the back is a mirror of the front.
- For a true all-round model, upload a `.glb` made by a 3D scanner or an AI tool such as Meshy or Tripo.

## Other settings
- `js/config.js`: fallback WhatsApp number (the admin Settings tab overrides it).
- `css/style.css`: the green is `--g` at the top.
- A wall fits up to 8 hanging items or 9 shelf items.

## Files
- `index.html` the store, `admin.html` the admin
- `js/app.js` the 3D showroom, door, camera moves, product view and bag
- `js/photo3d.js` the photo-to-3D engine, `js/admin.js` the admin, `js/idb.js` draft storage
- `data/store.js` your rooms, products and settings (the admin updates this file)
- `data/img/` and `data/models/` your uploaded photos and 3D models
- `vendor/` three.js, GLTFLoader and JSZip, `fonts/` the Archivo font

## Good to know
Products without a photo are drawn in code. Photos and models you upload only appear in the 3D room when the site is hosted online or served with `npx serve`; if you open `index.html` straight from the folder, the browser blocks them and a drawn jacket is shown instead.
