# Tribe setup guide

## 1. Supabase
1. Create a project at supabase.com. Note URL and anon key.
2. SQL Editor -> paste schema.sql -> Run.
3. Storage -> create bucket `product-images` (public read).
4. Authentication -> Users -> add admin user (email+password).
5. SQL: insert into admins(user_id) values ('<admin uuid>');

## 2. Netlify
1. Push repo or drag folder. Set env vars from .env.example.
2. npm install (zod, supabase-js) runs on deploy.
3. Deploy.

## 3. Front-end config
The storefront tries `/.netlify/functions/get-public-store` for published products and falls back to `data/store.js` if the remote catalog is unavailable or empty. Admin drafts are shown only through the admin preview.

## 4. Test
Follow QA checklist in QA.md.

## Security checklist
- anon key only in front-end; service role only in Netlify env.
- RLS on all tables.
- Functions validate with zod, CORS locked, honeypot on forms.
- Security headers in netlify.toml.
