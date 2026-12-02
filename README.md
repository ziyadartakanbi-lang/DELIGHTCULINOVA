# Delight Culinova website

A responsive Vite website for Delight Culinova Limited, with a Supabase product catalogue and owner dashboard.

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/migrations/20261202180000_catalog.sql`. This creates the product tables, access policies and public product-image bucket.
3. Invite the owner from **Authentication → Users → Invite user**. The site has no public sign-up.
4. In the SQL Editor, look up the invited account:

   ```sql
   select id, email from auth.users where email = 'OWNER_EMAIL';
   ```

   Add that user's UUID to the owner allowlist:

   ```sql
   insert into public.store_admins (user_id) values ('OWNER_USER_UUID');
   ```

5. Copy `.env.example` to `.env`. In the Supabase project settings, add the **Project URL** as `VITE_SUPABASE_URL` and the **publishable/anon key** as `VITE_SUPABASE_ANON_KEY`. These are public client settings; never use the service-role key in the website.
6. Add `http://127.0.0.1:5173/admin.html` and your production `https://YOUR_DOMAIN/admin.html` to Supabase **Authentication → URL Configuration → Redirect URLs**. Set the production site URL there too; password reset links return to `/admin.html`.
7. Run `npm install` once, then `npm run dev`. Open `http://127.0.0.1:5173/admin.html` and sign in with the invited account.

Set the same two public Vite variables in your hosting provider before building for production. The database row-level security policies restrict product changes and image uploads to explicitly allowlisted owners; the public catalogue can only read available products.

## Updating the website content

- Replace `assets/delight-culinova-logo.jpeg` to use a different logo.
- The owner can add, edit, hide, or delete catalogue entries at `/admin.html`. Products support a name, category, description, optional NGN price and optional JPG, PNG or WebP photo.
- Update the service descriptions, contact details, and enquiry options in `index.html` as the business adds or changes its offerings.
- The enquiry form opens a WhatsApp message to the supplied business number. It does not confirm bookings or store customer details.
- The welcome screen features a young woman chef stirring a pot, packing a delivery and smiling. It can be skipped and is omitted for visitors who prefer reduced motion.
