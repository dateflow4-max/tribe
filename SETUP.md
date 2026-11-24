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
Edit js/config.js to set supabaseUrl/supabaseAnon if not using functions proxy. The site reads public data via /.netlify/functions/get-public-store.

## 4. Test
Follow QA checklist in QA.md.

## Security checklist
- anon key only in front-end; service role only in Netlify env.
- RLS on all tables.
- Functions validate with zod, CORS locked, honeypot on forms.
- Security headers in netlify.toml.
" filePath">
C:\Users\user\Documents\trib\SETUP.md